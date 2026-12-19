import { minute } from "./constants";
import { effectiveCapacity } from "./eligibility";
import type { EmergencyRequest, Hospital, Reservation, Snapshot } from "./model";
import { type labels, requests } from "./operations";
import { freshness } from "./readiness";
import { candidates, type Recommendation } from "./recommendation";

export type Source = {
  snapshot: Snapshot;
  emergencies: EmergencyRequest[];
  results: Record<string, Recommendation>;
  destinations: Record<string, string>;
};
export const active = (e: EmergencyRequest) => e.status === "active" || e.status === "transport";
export function siteRow(h: Hospital, s: Snapshot) {
  const all = requests(s, h.id);
  const holds = all.filter((r) => r.state === "confirmed");
  const occupied = all.filter((r) => r.state === "completed" && r.restoredAt == null);
  const pending = all.filter((r) => r.state === "pending");
  const report = freshness(h, s.settings);
  const current = ["FRESH", "VERIFIED"].includes(report.status);
  const free = effectiveCapacity(h, s);
  return { h, free, holds, occupied, pending, report, current };
}
export type Site = ReturnType<typeof siteRow>;
export function quantity(list: Reservation[], key: keyof typeof labels) {
  return list.reduce((n, r) => n + (r.resources[key] ?? 0), 0);
}
export function caseRow(e: EmergencyRequest, data: Source) {
  const result: Recommendation | undefined = data.results[e.id];
  const records = data.snapshot.reservations.filter((r) => r.emergencyId === e.id);
  const last =
    records.find((r) => r.state === "confirmed") ??
    records.find((r) => r.state === "pending" && r.hospitalId === data.destinations[e.id]) ??
    records.find((r) => r.state === "pending") ??
    records.at(-1);
  const destination = last?.state === "confirmed" ? last.hospitalId : (data.destinations[e.id] ?? last?.hospitalId);
  const hospital = data.snapshot.hospitals.find((h) => h.id === destination);
  const all = result ? candidates(result) : [];
  const selected = all.find((c) => c.hospitalId === destination);
  const nearest = all.find((c) => c.hospitalId === result?.baselines.nearest?.hospitalId);
  const working = active(e);
  let state = "Assigned";
  if (!working) state = e.status === "completed" ? "Completed" : "Cancelled";
  else if (last?.state === "confirmed") state = last.arrivedAt == null ? "Accepted" : "Arrived";
  else if (last?.state === "pending") state = "Awaiting response";
  else if (last?.rejection && !data.destinations[e.id]) state = "Rejected";
  else if (!result?.primary) state = "Manual coordination";
  else if (last && last.hospitalId === destination) state = last.state;
  const travel = selected?.estimatedTravelMinutes;
  const arrival =
    travel != null ? (last?.hospitalId === destination ? last.createdAt : e.createdAt) + travel * minute : null;
  return { e, result, records, last, hospital, selected, nearest, working, state, arrival };
}
export type Case = ReturnType<typeof caseRow>;
export const severity = ["Critical", "High", "Attention", "Information"] as const;
export type Issue = {
  id: string;
  type: string;
  severity: (typeof severity)[number];
  emergencyId?: string;
  hospitalId?: string;
  reservationId?: string;
  message: string;
  action: string;
};
export const limits = { response: 3, expiry: 3 };
export function detect(source: Source) {
  const { snapshot: s } = source;
  const { now, offline } = s.settings;
  const issues = new Map<string, Issue>();
  function add(
    type: string,
    level: number,
    message: string,
    action: string,
    e?: EmergencyRequest,
    hospitalId?: string,
    r?: Reservation,
  ) {
    const id = [type, e?.id, hospitalId, r?.id].join(":");
    issues.set(id, {
      id,
      type,
      severity: severity[level],
      emergencyId: e?.id,
      hospitalId,
      reservationId: r?.id,
      message,
      action,
    });
  }
  if (offline)
    add(
      "Network interruption",
      0,
      "Hospital reports are cached. Availability needs manual confirmation.",
      "Review feed settings",
    );
  for (const e of source.emergencies.filter(active)) {
    const { result, last, state, selected, nearest, hospital } = caseRow(e, source);
    const review = "Review alternatives";
    for (const r of s.reservations) {
      if (r.emergencyId !== e.id || r.state !== "pending" || now - r.createdAt < limits.response * minute) continue;
      const site = s.hospitals.find((x) => x.id === r.hospitalId);
      add(
        "Response overdue",
        2,
        `${site?.name ?? r.hospitalId} has not answered ${e.id}.`,
        "Review request",
        e,
        r.hospitalId,
        r,
      );
    }
    if (!result?.primary)
      add("No eligible hospital", 0, `${e.id} has no verified reachable match.`, "Coordinate manually", e);
    if (state === "Rejected")
      add(
        "Hospital rejection",
        1,
        `${hospital?.name} declined ${e.id}. ${last?.rejection}`,
        review,
        e,
        hospital?.id,
        last,
      );
    const relevant = selected ?? nearest;
    if (relevant && !offline && relevant.status === "VERIFICATION_REQUIRED")
      add(
        "Verification required",
        2,
        `${relevant.name} · ${relevant.freshness.message}`,
        "Request verification",
        e,
        relevant.hospitalId,
      );
    if (!selected || !hospital || state === "Rejected") continue;
    const name = hospital.name;
    if (selected.estimatedTravelMinutes === null)
      add(
        "Route disrupted",
        0,
        `${e.id} to ${name} · ${selected.disruptionWarnings.join(" ")}`,
        review,
        e,
        hospital.id,
        last,
      );
    const open = last?.hospitalId === hospital.id && last.state === "confirmed";
    if (open && last.arrivedAt == null && last.expiresAt - now <= limits.expiry * minute)
      add(
        "Reservation expiring",
        1,
        `${name} · ${last.id} expires within ${limits.expiry} min.`,
        "Review hold",
        e,
        hospital.id,
        last,
      );
    if (last?.state === "expired" && last.hospitalId === hospital.id)
      add("Request expired", 1, `${e.id} has no active commitment at ${name}.`, review, e, hospital.id, last);
    const failures = selected.reasons.filter((r) => r.severity === "exclude");
    if (failures.length) {
      const held = failures.some((f) => f.code === "RESOURCE_RESERVED");
      const conflict = open || held;
      add(
        conflict ? "Reservation conflict" : "Required resource change",
        conflict ? 0 : 1,
        `${e.ambulanceId} · ${name}. ${failures.map((f) => f.message).join(" ")}`,
        review,
        e,
        hospital.id,
        last,
      );
    }
  }
  if (!offline) {
    const sites = s.hospitals.map((h) => siteRow(h, s));
    const stale = sites.filter((x) => x.report.status === "STALE");
    if (stale.length)
      add(
        "Stale reports",
        3,
        `${stale.length} stale reports · ${stale.map((x) => x.h.locality).join(", ")}`,
        "Review hospitals",
      );
    const empty = sites.filter((x) => x.free.icu === 0 && x.h.open && !x.h.suspended && x.current);
    if (empty.length)
      add(
        "Resource shortage",
        2,
        `${empty.length} reporting sites have no free ICU beds · ${empty.map((x) => x.h.locality).join(", ")}`,
        "Review capacity",
      );
  }
  return [...issues.values()];
}
export type Tracking = Record<string, { at: number; ack?: number; resolved?: number }>;
export function track(issues: Issue[], old: Tracking, now: number) {
  const result = { ...old };
  const current = new Set(issues.map((i) => i.id));
  for (const [id, entry] of Object.entries(old))
    if (entry.resolved == null && !current.has(id)) result[id] = { ...entry, resolved: now };
  for (const { id } of issues) if (!old[id] || old[id].resolved != null) result[id] = { at: now };
  return result;
}
export function network(source: Source & { tracking: Tracking; issues: Issue[] }) {
  const { snapshot: s, tracking } = source;
  const sites = s.hospitals.map((h) => siteRow(h, s));
  const cases = source.emergencies.map((e) => caseRow(e, source));
  const live = cases.filter((c) => c.working);
  const assigned = new Set(live.map((c) => c.e.ambulanceId).filter(Boolean));
  const fleet = [...new Set(cases.map((c) => c.e.ambulanceId))];
  const alerts = source.issues
    .map((i) => ({ ...i, ...tracking[i.id] }))
    .sort((a, b) => severity.indexOf(a.severity) - severity.indexOf(b.severity) || a.at - b.at);
  const attention = new Set(alerts.flatMap((i) => (i.emergencyId ? [i.emergencyId] : [])));
  const travel = live
    .filter((c) => source.destinations[c.e.id] || c.last?.state === "confirmed" || c.last?.state === "pending")
    .flatMap((c) =>
      c.selected?.rank && c.selected.estimatedTravelMinutes != null ? [c.selected.estimatedTravelMinutes] : [],
    );
  const sum = (fn: (x: Site) => number) => sites.reduce((n, x) => n + fn(x), 0);
  const reporting = sites.filter((x) => x.current).length;
  const accepted = sites.flatMap((x) => x.holds);
  const stats = {
    active: live.length,
    completed: cases.filter((c) => c.state === "Completed").length,
    assigned: assigned.size,
    unassigned: live.filter((c) => !c.e.ambulanceId).length,
    available: fleet.filter((a) => !assigned.has(a)).length,
    total: sites.length,
    reporting,
    verification: sites.length - reporting,
    suspended: sites.filter((x) => x.h.suspended).length,
    icu: sum((x) => x.free.icu ?? 0),
    reserved: sum((x) => quantity(x.holds, "icu")),
    occupied: sum((x) => quantity(x.occupied, "icu")),
    ventilators: sum((x) => x.free.ventilator ?? 0),
    pending: sum((x) => x.pending.length),
    accepted: new Set(accepted.map((r) => r.emergencyId)).size,
    holds: accepted.length,
    rejected: s.reservations.filter((r) => r.rejection).length,
    expiring: alerts.filter((i) => i.type === "Reservation expiring").length,
    conflicts: alerts.filter((i) => i.type === "Reservation conflict").length,
    manual: live.filter((c) => !c.result?.primary).length,
    attention: attention.size,
    average: travel.length ? Number((travel.reduce((a, b) => a + b, 0) / travel.length).toFixed(1)) : null,
  };
  return { stats, alerts, cases, live, sites, fleet, attention, settings: s.settings };
}
export type Network = ReturnType<typeof network>;
export function timeline<T extends { at: number }>(events: T[]) {
  return [...events].reverse().sort((a, b) => b.at - a.at);
}
export function contextId(ids: string[], id: string | null) {
  return id && ids.includes(id) ? id : undefined;
}
