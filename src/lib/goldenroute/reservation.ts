import { minute } from "./constants";
import { eligibility } from "./eligibility";
import type { EmergencyRequest, Reservation, Snapshot } from "./model";

export function expire(s: Snapshot): Snapshot {
  const reservations = s.reservations.map(
    (r): Reservation =>
      r.arrivedAt == null && ["pending", "confirmed"].includes(r.state) && r.expiresAt <= s.settings.now
        ? { ...r, state: "expired" }
        : r,
  );
  return {
    ...s,
    reservations,
    alerts: s.alerts.filter(
      (a) =>
        a.state === "rejected" ||
        reservations.some(
          (r) =>
            r.emergencyId === a.emergencyId &&
            r.hospitalId === a.hospitalId &&
            ["pending", "confirmed", "completed"].includes(r.state),
        ),
    ),
  };
}

export function requestHold(s: Snapshot, e: EmergencyRequest, hospitalId: string, delay = 0): Snapshot {
  const related = s.reservations.filter((r) => r.emergencyId === e.id);
  if (
    related.some(
      (r) =>
        r.state === "completed" || r.state === "confirmed" || (r.hospitalId === hospitalId && r.state === "pending"),
    )
  )
    return s;
  if (s.alerts.some((a) => a.emergencyId === e.id && a.hospitalId === hospitalId && a.state === "rejected")) return s;
  const { now, expiryMinutes } = s.settings;
  const hold: Reservation = {
    id: `R${s.reservations.length + 1}`,
    emergencyId: e.id,
    hospitalId,
    resources: e.resources,
    request: e,
    createdAt: now,
    confirmedAt: null,
    expiresAt: now + expiryMinutes * minute,
    state: "pending",
  };
  return {
    ...s,
    reservations: [...s.reservations, hold],
    alerts: [...s.alerts, { emergencyId: e.id, hospitalId, at: now, state: "pending", delay }],
  };
}

export function confirm(s: Snapshot, e: EmergencyRequest, id: string) {
  const hold = s.reservations.find((r) => r.id === id && r.emergencyId === e.id);
  const hospital = s.hospitals.find((h) => h.id === hold?.hospitalId);
  if (!hold || !hospital || hold.expiresAt <= s.settings.now)
    return { ok: false, reason: "Missing or expired request", snapshot: s };
  if (hold.state === "confirmed") return { ok: true, reason: "Already confirmed", snapshot: s };
  if (hold.state !== "pending") return { ok: false, reason: "Inactive request", snapshot: s };
  if (!s.alerts.some((a) => a.emergencyId === e.id && a.hospitalId === hospital.id && a.state === "pending"))
    return { ok: false, reason: "Request is no longer pending", snapshot: s };
  if (hold.request && JSON.stringify(hold.request) !== JSON.stringify(e))
    return { ok: false, reason: "Requirements changed. Request a new pre-alert.", snapshot: s };
  const check = eligibility(hospital, e, s);
  if (!check.requiredResourceMatch)
    return { ok: false, reason: check.reasons.map((r) => r.message).join(" "), snapshot: s };
  const { now, expiryMinutes } = s.settings;
  const reservations = s.reservations.map((r): Reservation => {
    if (r.id === id)
      return {
        ...r,
        state: "confirmed",
        confirmedAt: now,
        preparation: "Pending",
        tasks: [],
        expiresAt: now + expiryMinutes * minute,
      };
    return r.emergencyId === e.id && r.state === "pending" ? { ...r, state: "cancelled" } : r;
  });
  const snapshot = expire({
    ...s,
    reservations,
    alerts: s.alerts.map((a) =>
      a.emergencyId === e.id && a.hospitalId === hospital.id ? { ...a, state: "accepted", at: now } : a,
    ),
  });
  return { ok: true, reason: "Accepted and reserved", snapshot };
}
