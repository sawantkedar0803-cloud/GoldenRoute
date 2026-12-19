import { createStore } from "zustand/vanilla";

import { createSnapshot } from "../../data/goldenroute/fixtures";
import {
  type EmergencyRequest,
  emergencySchema,
  type Hospital,
  type SimulationSettings,
  type Snapshot,
  snapshotSchema,
} from "../../lib/goldenroute/model";
import { type Recommendation, ranked, recommend } from "../../lib/goldenroute/recommendation";
import { confirm, expire, requestHold } from "../../lib/goldenroute/reservation";

type Data = {
  snapshot: Snapshot;
  emergencies: EmergencyRequest[];
  destinations: Record<string, string>;
  history: { at: number; event: string }[];
};
function initial(): Data {
  return { snapshot: createSnapshot(), emergencies: [], destinations: {}, history: [] };
}
function derive(data: Data) {
  const results: Record<string, Recommendation> = {};
  for (const emergency of data.emergencies) {
    if (["active", "transport"].includes(emergency.status))
      results[emergency.id] = recommend({ emergency, snapshot: data.snapshot });
  }
  return { ...data, results, ambulances: [...new Set(data.emergencies.map((e) => e.ambulanceId))] };
}

export function createGoldenRouteStore() {
  return createStore<ReturnType<typeof initialize>>(initialize);
}
function initialize(set: (value: ReturnType<typeof derive>) => void, get: () => ReturnType<typeof derive>) {
  function commit(event: string, changes: Partial<Data>) {
    const old = get();
    const snapshot = snapshotSchema.parse(changes.snapshot ?? old.snapshot);
    const history = [...old.history, { at: snapshot.settings.now, event }];
    set(
      derive({
        snapshot,
        history,
        emergencies: changes.emergencies ?? old.emergencies,
        destinations: changes.destinations ?? old.destinations,
      }),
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
    commit(`Simulation ${JSON.stringify(patch)}`, {
      snapshot: expire({ ...s, settings: { ...s.settings, ...patch } }),
    });
  }
  function acceptEmergency(reservationId: string) {
    const s = get().snapshot;
    const r = s.reservations.find((item) => item.id === reservationId);
    if (!r) return { ok: false, reason: "Unknown reservation" };
    const result = confirm(s, active(r.emergencyId), reservationId);
    if (result.snapshot !== s) commit(`${result.reason} ${reservationId}`, { snapshot: result.snapshot });
    return { ok: result.ok, reason: result.reason };
  }
  function updateHospitalResources(
    id: string,
    patch: Partial<
      Pick<
        Hospital,
        "capacity" | "specialists" | "facilities" | "blood" | "preparation" | "open" | "suspended" | "connected"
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
            updatedAt: s.settings.now,
            confirmedAt: verifyFullReport ? s.settings.now : null,
          },
    );
    commit(`Resource report ${id}`, { snapshot: { ...s, hospitals } });
  }
  function canSelect(id: string, hospitalId: string) {
    active(id);
    return ranked(get().results[id]).some((c) => c.hospitalId === hospitalId);
  }
  return {
    ...derive(initial()),
    createEmergency(input: EmergencyRequest) {
      const e = emergencySchema.parse(input);
      if (get().emergencies.some((item) => item.id === e.id)) throw new Error("Duplicate emergency");
      commit(`Created ${e.id}`, { emergencies: [...get().emergencies, e] });
    },
    updateEmergency(input: EmergencyRequest) {
      const e = emergencySchema.parse(input);
      active(e.id);
      if (
        get().snapshot.reservations.some(
          (r) => r.emergencyId === e.id && ["pending", "confirmed", "completed"].includes(r.state),
        )
      )
        throw new Error("Resolve existing requests before editing");
      const destinations = { ...get().destinations };
      delete destinations[e.id];
      commit(`Updated ${e.id}`, {
        destinations,
        emergencies: get().emergencies.map((item) => (item.id === e.id ? e : item)),
      });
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
      if (snapshot !== s) commit(`Pre-alert ${id} ${hospitalId}`, { snapshot });
      return snapshot.reservations.find(
        (r) => r.emergencyId === id && r.hospitalId === hospitalId && ["pending", "confirmed"].includes(r.state),
      )?.id;
    },
    acceptEmergency,
    rejectEmergency(id: string, hospitalId: string) {
      active(id);
      const s = get().snapshot;
      const reservations = s.reservations.map((r) =>
        r.emergencyId === id && r.hospitalId === hospitalId && ["pending", "confirmed"].includes(r.state)
          ? { ...r, state: "cancelled" as const }
          : r,
      );
      const alerts = s.alerts.filter((a) => a.emergencyId !== id || a.hospitalId !== hospitalId);
      const destinations = { ...get().destinations };
      if (destinations[id] === hospitalId) delete destinations[id];
      commit(`Declined ${id} ${hospitalId}`, {
        destinations,
        snapshot: {
          ...s,
          reservations,
          alerts: [...alerts, { emergencyId: id, hospitalId, at: s.settings.now, state: "rejected", delay: 0 }],
        },
      });
    },
    releaseReservation(id: string, state: "cancelled" | "released" | "completed" = "released") {
      const s = get().snapshot;
      const hold = s.reservations.find((r) => r.id === id);
      if (!hold || !(hold.state === "confirmed" || (hold.state === "pending" && state !== "completed"))) return;
      const reservations = s.reservations.map((r) => (r.id === id ? { ...r, state } : r));
      const emergencies = get().emergencies.map((e) =>
        e.id === hold.emergencyId && state === "completed" ? { ...e, status: "completed" as const } : e,
      );
      commit(`${state} ${id}`, { snapshot: expire({ ...s, reservations }), emergencies });
    },
    selectDestination(id: string, hospitalId: string) {
      active(id);
      if (!canSelect(id, hospitalId)) throw new Error("Select an eligible, reachable hospital");
      commit(`Crew selected ${id} ${hospitalId}`, { destinations: { ...get().destinations, [id]: hospitalId } });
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
