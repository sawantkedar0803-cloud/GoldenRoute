import { createStore } from "zustand/vanilla";

import { createSnapshot } from "../../data/goldenroute/fixtures";
import type { Reservation } from "../../lib/goldenroute/model";
import {
  type EmergencyRequest,
  emergencySchema,
  type Hospital,
  type SimulationSettings,
  type Snapshot,
  snapshotSchema,
} from "../../lib/goldenroute/model";
import { detect, track } from "../../lib/goldenroute/network";
import { checklist } from "../../lib/goldenroute/operations";
import { type Recommendation, ranked, recommend } from "../../lib/goldenroute/recommendation";
import { confirm, expire, requestHold } from "../../lib/goldenroute/reservation";
import { type Data, decode } from "./session";

function initial(): Data {
  return {
    snapshot: snapshotSchema.parse(createSnapshot()),
    emergencies: [],
    destinations: {},
    history: [],
    running: false,
    tracking: {},
  };
}

import { localRoute, type RoutingProvider } from "../../lib/goldenroute/routing";

function derive(data: Data, route: RoutingProvider = localRoute) {
  const results: Record<string, Recommendation> = {};
  for (const emergency of data.emergencies) {
    if (["active", "transport"].includes(emergency.status))
      results[emergency.id] = recommend({ emergency, snapshot: data.snapshot }, route);
  }
  const issues = detect({ ...data, results });
  return {
    ...data,
    issues,
    tracking: track(issues, data.tracking, data.snapshot.settings.now),
    results,
    ambulances: [...new Set(data.emergencies.map((e) => e.ambulanceId))],
  };
}

export function createGoldenRouteStore() {
  return createStore<ReturnType<typeof initialize>>(initialize);
}
function initialize(set: (value: ReturnType<typeof derive>) => void, get: () => ReturnType<typeof derive>) {
  const routes = new Map<string, ReturnType<RoutingProvider>>();
  const cached: RoutingProvider = (point, h, s) => {
    const key = JSON.stringify([point, h.id, h.coordinates, s.conditions[h.corridor] ?? s.traffic, s.comparison]);
    const hit = routes.get(key);
    if (hit) return hit;
    const route = localRoute(point, h, s);
    if (routes.size > 600) routes.clear();
    routes.set(key, route);
    return route;
  };
  function commit(event: string, changes: Partial<Data>, hospitalId?: string, r?: Reservation, caseId?: string) {
    const old = get();
    const snapshot = snapshotSchema.parse(changes.snapshot ?? old.snapshot);
    const at = snapshot.settings.now;
    const history = [...old.history];
    if (event)
      history.push({
        at,
        event,
        hospitalId: r?.hospitalId ?? hospitalId,
        emergencyId: r?.emergencyId ?? caseId,
        reservationId: r?.id,
      });
    for (const [i, item] of snapshot.reservations.entries()) {
      if (item.state === "expired" && old.snapshot.reservations[i]?.state !== "expired")
        history.push({
          at,
          event: "Reservation expired",
          hospitalId: item.hospitalId,
          emergencyId: item.emergencyId,
          reservationId: item.id,
        });
    }
    set(
      derive(
        {
          running: changes.running ?? old.running,
          tracking: changes.tracking ?? old.tracking,
          snapshot,
          history,
          emergencies: (changes.emergencies ?? old.emergencies).map((e) => {
            if (e.status === "completed" || e.status === "cancelled") return e;
            if (snapshot.reservations.some((item) => item.emergencyId === e.id && item.state === "confirmed"))
              return { ...e, status: "transport" as const };
            if (
              e.status === "transport" &&
              old.snapshot.reservations.some((item) => item.emergencyId === e.id && item.state === "confirmed")
            )
              return { ...e, status: "active" as const };
            return e;
          }),
          destinations: changes.destinations ?? old.destinations,
        },
        cached,
      ),
    );
  }
  function active(id: string) {
    const e = get().emergencies.find((item) => item.id === id);
    if (!e || !Object.hasOwn(get().results, id)) throw new Error("Unknown or closed emergency");
    return e;
  }
  function updateSettings(patch: Partial<SimulationSettings>) {
    const s = get().snapshot;
    if (patch.now !== undefined && patch.now < s.settings.now) throw new Error("Clock cannot go backwards");
    commit(
      Object.keys(patch).length === 1 && patch.now !== undefined
        ? ""
        : `Simulation · ${Object.entries(patch)
            .map(([k, v]) => `${k} ${String(v) || "cleared"}`)
            .join(", ")}`,
      {
        snapshot: expire({ ...s, settings: { ...s.settings, ...patch } }),
      },
    );
  }
  function acceptEmergency(reservationId: string) {
    const s = get().snapshot;
    const r = s.reservations.find((item) => item.id === reservationId);
    if (!r) return { ok: false, reason: "Unknown reservation" };
    if (!["pending", "confirmed"].includes(r.state))
      return { ok: false, reason: "This request was already processed." };
    const result = confirm(s, active(r.emergencyId), reservationId);
    if (result.snapshot !== s) commit("Accepted and reserved", { snapshot: result.snapshot }, r.hospitalId, r);
    else if (!result.ok) commit(`Reservation conflict · ${result.reason}`, {}, r.hospitalId, r);
    return { ok: result.ok, reason: result.reason };
  }
  function updateHospitalResources(
    id: string,
    patch: Partial<
      Pick<
        Hospital,
        | "capacity"
        | "specialists"
        | "facilities"
        | "blood"
        | "preparation"
        | "open"
        | "suspended"
        | "connected"
        | "workload"
      >
    >,
    verifyFullReport = false,
  ) {
    const s = get().snapshot;
    if (!s.hospitals.some((h) => h.id === id)) throw new Error("Unknown hospital");
    const hospitals = s.hospitals.map((h) =>
      h.id !== id
        ? h
        : {
            ...h,
            ...patch,
            verified: verifyFullReport,
            source: "manual" as const,
            updatedAt: verifyFullReport ? s.settings.now : h.updatedAt,
            confirmedAt: verifyFullReport ? s.settings.now : null,
          },
    );
    commit(
      verifyFullReport ? "Availability verified" : `Updated ${Object.keys(patch).join(", ")}`,
      { snapshot: { ...s, hospitals } },
      id,
    );
  }
  function canSelect(id: string, hospitalId: string) {
    active(id);
    return ranked(get().results[id]).some((c) => c.hospitalId === hospitalId);
  }
  return {
    ...derive(initial()),
    setRunning(running: boolean) {
      if (get().running !== running) commit(running ? "Clock resumed" : "Clock paused", { running });
    },
    tick() {
      if (get().running) updateSettings({ now: get().snapshot.settings.now + 1000 });
    },
    acknowledge(id: string) {
      const { tracking, snapshot, issues } = get();
      const i = issues.find((x) => x.id === id);
      if (!i || tracking[id].ack != null) return;
      commit(
        `Acknowledged · ${i.type}`,
        { tracking: { ...tracking, [id]: { ...tracking[id], ack: snapshot.settings.now } } },
        i.hospitalId,
        snapshot.reservations.find((r) => r.id === i.reservationId),
        i.emergencyId,
      );
    },
    requestVerification(id: string) {
      if (get().snapshot.hospitals.some((h) => h.id === id)) commit("Verification requested", {}, id);
    },
    restore(raw: string) {
      set(derive(decode(raw)));
    },
    verifyAvailability(id: string) {
      updateHospitalResources(id, {}, true);
    },
    updatePreparation(id: string, tasks: string[], preparation: NonNullable<Reservation["preparation"]>) {
      const s = get().snapshot;
      const r = s.reservations.find((x) => x.id === id && x.state === "confirmed");
      if (!r) return false;
      const allowed = checklist(active(r.emergencyId));
      const checked = allowed.filter((t) => tasks.includes(t));
      if (preparation === "Ready to receive" && checked.length !== allowed.length) return false;
      commit(
        `Preparation · ${preparation} (${checked.length}/${allowed.length})`,
        {
          snapshot: {
            ...s,
            reservations: s.reservations.map((x) => (x.id === id ? { ...x, preparation, tasks: checked } : x)),
          },
        },
        r.hospitalId,
        r,
      );
      return true;
    },
    markArrived(id: string) {
      const s = get().snapshot;
      const r = s.reservations.find((x) => x.id === id && x.state === "confirmed" && x.arrivedAt == null);
      if (!r) return false;
      commit(
        "Patient arrived",
        {
          snapshot: {
            ...s,
            reservations: s.reservations.map((x) => (x.id === id ? { ...x, arrivedAt: s.settings.now } : x)),
          },
        },
        r.hospitalId,
        r,
      );
      return true;
    },
    restoreOccupancy(id: string) {
      const s = get().snapshot;
      const r = s.reservations.find((x) => x.id === id && x.state === "completed" && x.restoredAt == null);
      if (!r) return false;
      commit(
        "Occupied capacity restored",
        {
          snapshot: {
            ...s,
            reservations: s.reservations.map((x) => (x.id === id ? { ...x, restoredAt: s.settings.now } : x)),
          },
        },
        r.hospitalId,
        r,
      );
      return true;
    },
    createEmergency(input: EmergencyRequest) {
      const e = emergencySchema.parse(input);
      if (
        get().emergencies.some(
          (item) => item.id !== e.id && item.ambulanceId === e.ambulanceId && get().results[item.id],
        )
      )
        throw Error("Ambulance already assigned");
      if (get().emergencies.some((item) => item.id === e.id)) throw new Error("Duplicate emergency");
      commit(`Created ${e.id}`, { emergencies: [...get().emergencies, e] }, undefined, undefined, e.id);
    },
    updateEmergency(input: EmergencyRequest) {
      const e = emergencySchema.parse(input);
      if (
        get().emergencies.some(
          (item) => item.id !== e.id && item.ambulanceId === e.ambulanceId && get().results[item.id],
        )
      )
        throw Error("Ambulance already assigned");
      active(e.id);
      if (
        get().snapshot.reservations.some(
          (r) => r.emergencyId === e.id && ["pending", "confirmed", "completed"].includes(r.state),
        )
      )
        throw new Error("Resolve existing requests before editing");
      const destinations = { ...get().destinations };
      delete destinations[e.id];
      commit(
        `Updated ${e.id}`,
        {
          destinations,
          emergencies: get().emergencies.map((item) => (item.id === e.id ? e : item)),
        },
        undefined,
        undefined,
        e.id,
      );
    },
    updateHospitalResources,
    updateSpecialistAvailability(
      id: string,
      key: keyof Hospital["specialists"],
      value: Hospital["specialists"][typeof key],
    ) {
      const h = get().snapshot.hospitals.find((item) => item.id === id);
      if (!h) throw new Error("Unknown hospital");
      updateHospitalResources(id, { specialists: { ...h.specialists, [key]: value } });
    },
    evaluateHospitals(id: string) {
      active(id);
      return get().results[id];
    },
    sendPreAlert(id: string, hospitalId: string, delay = 0) {
      const s = get().snapshot;
      if (!canSelect(id, hospitalId)) return undefined;
      const snapshot = requestHold(s, active(id), hospitalId, delay);
      if (snapshot !== s) commit("Pre-alert received", { snapshot }, hospitalId, snapshot.reservations.at(-1));
      return snapshot.reservations.find(
        (r) => r.emergencyId === id && r.hospitalId === hospitalId && ["pending", "confirmed"].includes(r.state),
      )?.id;
    },
    acceptEmergency,
    rejectEmergency(
      id: string,
      hospitalId: string,
      reason = "Hospital declined this emergency.",
      note = "",
      requestId?: string,
    ) {
      const s = get().snapshot;
      const r = s.reservations.find(
        (x) =>
          x.emergencyId === id &&
          x.hospitalId === hospitalId &&
          x.state === "pending" &&
          (!requestId || x.id === requestId),
      );
      if (!r || !reason.trim()) return false;
      const rejection = [reason.trim(), note.trim()].filter(Boolean).join(" · ").slice(0, 260);
      const destinations = { ...get().destinations };
      if (destinations[id] === hospitalId) delete destinations[id];
      const reservations = s.reservations.map((x) =>
        x.id === r.id ? { ...x, state: "cancelled" as const, rejection, decidedAt: s.settings.now } : x,
      );
      const alerts = s.alerts.map((a) =>
        a.emergencyId === id && a.hospitalId === hospitalId
          ? { ...a, state: "rejected" as const, reason: rejection, at: s.settings.now }
          : a,
      );
      commit(`Declined · ${rejection}`, { destinations, snapshot: { ...s, reservations, alerts } }, hospitalId, r);
      return true;
    },
    releaseReservation(id: string, state: "cancelled" | "released" | "completed" = "released") {
      const s = get().snapshot;
      const hold = s.reservations.find((r) => r.id === id);
      if (!hold || !(hold.state === "confirmed" || (hold.state === "pending" && state !== "completed"))) return;
      if (hold.arrivedAt != null && state !== "completed") return;
      const reservations = s.reservations.map((r) =>
        r.id === id ? { ...r, state, completedAt: state === "completed" ? s.settings.now : undefined } : r,
      );
      const emergencies = get().emergencies.map((e) =>
        e.id === hold.emergencyId && state === "completed" ? { ...e, status: "completed" as const } : e,
      );
      commit(
        state === "completed" ? "Handover completed" : `Reservation ${state}`,
        { snapshot: expire({ ...s, reservations }), emergencies },
        hold.hospitalId,
        hold,
      );
    },
    selectDestination(id: string, hospitalId: string) {
      active(id);
      if (!canSelect(id, hospitalId)) throw new Error("Select an eligible, reachable hospital");
      commit(
        `Crew selected ${id} ${hospitalId}`,
        { destinations: { ...get().destinations, [id]: hospitalId } },
        hospitalId,
        undefined,
        id,
      );
    },
    updateSettings,
    expireReservations(now: number) {
      updateSettings({ now });
    },
    resetSimulation(seed?: Snapshot) {
      set(derive({ ...initial(), snapshot: snapshotSchema.parse(seed ?? createSnapshot()) }));
    },
  };
}
