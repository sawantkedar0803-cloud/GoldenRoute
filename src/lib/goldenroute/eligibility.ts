import { type EmergencyRequest, type Hospital, type Reservation, resources, type Snapshot } from "./model";
import { shortage } from "./operations";
import { freshness } from "./readiness";

export function consumes(r: Reservation, now: number) {
  return (
    (r.state === "completed" && r.restoredAt == null) ||
    (r.state === "confirmed" && (r.arrivedAt != null || r.expiresAt > now))
  );
}
export function effectiveCapacity(h: Hospital, s: Snapshot, own?: string) {
  const holds = s.reservations.filter(
    (r) => r.hospitalId === h.id && consumes(r, s.settings.now) && !(r.state === "confirmed" && r.emergencyId === own),
  );
  const free = {} as Record<(typeof resources)[number], number | null>;
  for (const key of resources) {
    const available = h.capacity[key].available;
    const held = holds.reduce((sum, r) => sum + (r.resources[key] ?? 0), 0);
    free[key] = available == null ? null : Math.max(0, available - held);
  }
  return free;
}
export type Reason = { code: string; resource: string; message: string; severity: "exclude" | "verify" };
export function eligibility(h: Hospital, e: EmergencyRequest, s: Snapshot) {
  const data = freshness(h, s.settings);
  const current = data.status === "FRESH" || data.status === "VERIFIED";
  const reasons: Reason[] = [];
  const warn = (code: string, resource: string, message: string) =>
    reasons.push({ code, resource, message, severity: "verify" });
  function exclude(code: string, resource: string, message: string, independent = false) {
    if (!current && !independent) warn(code, resource, `Last report only. ${message} Verify current status.`);
    else reasons.push({ code, resource, message, severity: "exclude" });
  }
  const unknown = (key: string) => warn("UNKNOWN_AVAILABILITY", key, `${key} availability unknown.`);
  if (data.status !== "FRESH" && data.status !== "VERIFIED")
    warn(
      { STALE: "STALE_DATA", UNKNOWN: "UNKNOWN_AVAILABILITY", VERIFY: "CONFIRMATION_REQUIRED" }[data.status],
      "report",
      `${data.message} Verification required.`,
    );
  const related = (a: { hospitalId: string; emergencyId: string }) => a.hospitalId === h.id && a.emergencyId === e.id;
  const alert = s.alerts.filter(related).at(-1);
  if (alert?.state === "rejected")
    exclude("REJECTED", "intake", alert.reason ?? "Hospital declined this emergency.", true);
  if (!h.open) exclude("EMERGENCY_DEPARTMENT_CLOSED", "department", "Emergency department closed.");
  if (h.suspended) exclude("INTAKE_SUSPENDED", "intake", "Intake suspended.");
  const free = effectiveCapacity(h, s, e.id);
  for (const key of resources) {
    const need = e.resources[key];
    if (!need) continue;
    const value = free[key];
    if (value === null) unknown(key);
    else if (value < need) {
      const reserved =
        (h.capacity[key].available ?? 0) >= need &&
        s.reservations.some(
          (r) =>
            r.hospitalId === h.id &&
            r.emergencyId !== e.id &&
            r.state === "confirmed" &&
            consumes(r, s.settings.now) &&
            r.resources[key],
        );
      exclude(
        reserved ? "RESOURCE_RESERVED" : `${key.toUpperCase()}_UNAVAILABLE`,
        key,
        shortage(key, need, value, reserved),
      );
    }
  }
  let mobilisation = 0;
  for (const key of new Set(e.specialists)) {
    const spec = h.specialists[key];
    if (spec.status === "unavailable") exclude("SPECIALIST_UNAVAILABLE", key, `${key} unavailable.`);
    else if (spec.status === "unknown") unknown(key);
    else if (!spec.confirmed || (spec.status === "onCall" && spec.minutes === null))
      warn("CONFIRMATION_REQUIRED", key, `${key} requires confirmation and a mobilisation estimate.`);
    else if (spec.status === "onCall") mobilisation = Math.max(mobilisation, spec.minutes ?? 0);
  }
  for (const key of new Set(e.facilities)) {
    const f = h.facilities[key];
    if (!f.installed || f.status === "unavailable")
      exclude("FACILITY_UNAVAILABLE", key, key + (f.installed ? " offline." : " not installed."), !f.installed);
    else if (f.status === "unknown") unknown(key);
  }
  if (e.blood) {
    if (h.blood[e.blood] === "unknown") unknown(e.blood);
    if (h.blood[e.blood] === "unavailable") exclude("BLOOD_UNAVAILABLE", e.blood, `${e.blood} unavailable.`);
  }
  const missingResources = reasons.filter((r) => r.severity === "exclude").map((r) => r.resource);
  const warnings = reasons.filter((r) => r.severity === "verify");
  let status: "INELIGIBLE" | "VERIFICATION_REQUIRED" | "ELIGIBLE" = "ELIGIBLE";
  if (missingResources.length) status = "INELIGIBLE";
  else if (warnings.length) status = "VERIFICATION_REQUIRED";
  const reservation = s.reservations.filter(related).at(-1);
  return {
    status,
    requiredResourceMatch: status === "ELIGIBLE",
    missingResources,
    warnings,
    reasons,
    freshness: data,
    effectiveCapacity: free,
    mobilisation,
    alert: alert ?? null,
    reservationStatus:
      reservation &&
      reservation.arrivedAt == null &&
      ["pending", "confirmed"].includes(reservation.state) &&
      reservation.expiresAt <= s.settings.now
        ? "expired"
        : (reservation?.state ?? "none"),
  };
}
