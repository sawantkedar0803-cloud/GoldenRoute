import { minute, policy } from "./constants";
import type { Hospital, PreAlert, SimulationSettings } from "./model";
export function freshness(h: Hospital, s: SimulationSettings) {
  const valid = (t: number | null | undefined): t is number =>
    t != null && Number.isSafeInteger(t) && t >= 0 && t <= s.now;
  const age = valid(h.updatedAt) ? (s.now - h.updatedAt) / minute : null;
  const verified =
    age !== null &&
    valid(h.confirmedAt) &&
    h.confirmedAt >= (h.updatedAt ?? 0) &&
    h.verified &&
    s.now - h.confirmedAt <= policy.fresh * minute;
  const report = h.source === "demoAPI" && h.connected && !h.verified;
  let status: "UNKNOWN" | "STALE" | "VERIFY" | "VERIFIED" | "FRESH" = "VERIFY";
  if (age === null) status = "UNKNOWN";
  else if (age > policy.stale) status = "STALE";
  else if (!s.offline && age <= policy.fresh) {
    if (verified) status = "VERIFIED";
    else if (report) status = "FRESH";
  }
  let warning = "";
  if (s.offline) warning = " Offline, cached data only.";
  else if (!h.connected && !verified) warning = " Feed disconnected. Verify by phone.";
  const message = age === null ? "Unknown resource timestamp." : `Resource report age ${Number(age.toFixed(2))} min.`;
  return {
    status,
    age,
    updatedAt: h.updatedAt,
    confirmedAt: h.confirmedAt,
    source: h.source,
    connected: h.connected,
    message: message + warning,
  };
}
export function readiness(travel: number, preparation: number, mobilisation: number, now: number, alert?: PreAlert) {
  const accepted = alert?.state === "accepted";
  const elapsed = accepted ? (now - alert.at) / minute : 0;
  const delay = alert?.delay ?? 0;
  const remaining = (duration: number) => Math.max(0, Math.ceil(delay + duration - elapsed));
  const provisional = delay ? `provisional start after ${delay} min` : "assuming immediate preparation";
  const preparationMinutes = remaining(preparation);
  const specialistMinutes = mobilisation ? remaining(mobilisation) : 0;
  return {
    preparationMinutes,
    specialistMinutes,
    estimatedReadyMinutes: Math.max(travel, preparationMinutes, specialistMinutes),
    assumption: accepted ? "acknowledged preparation" : provisional,
  };
}
