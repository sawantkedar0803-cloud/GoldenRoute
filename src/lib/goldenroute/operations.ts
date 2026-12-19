import { minute } from "./constants";
import type { EmergencyRequest, Reservation, Snapshot } from "./model";

export const labels = {
  icu: "ICU bed",
  emergencyBed: "Emergency bed",
  ventilator: "Ventilator",
  theatre: "Operating theatre",
  traumaBay: "Trauma bay",
  isolation: "Isolation room",
};
export function human(k: string) {
  return k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
}
export function shortage(key: keyof typeof labels, need: number, free: number, reserved: boolean) {
  if (reserved && key === "icu" && free === 0 && need === 1)
    return "The last ICU bed is reserved for another emergency.";
  const name = labels[key];
  return `${need} ${name}${need === 1 ? " is" : "s are"} required. ${free === 0 ? "No" : free} ${name}${free === 1 ? " is" : "s are"} available.${reserved ? " Capacity already allocated." : ""}`;
}
export const reasons = [
  "No ICU availability",
  "Ventilator unavailable",
  "Required specialist unavailable",
  "Emergency intake suspended",
  "Required facility unavailable",
  "Resource already reserved",
  "Preparation delay",
  "Other operational reason",
] as const;
export function checklist(e: EmergencyRequest) {
  const items = ["Notify emergency department", "Review ambulance ETA"];
  if (e.resources.icu || e.resources.emergencyBed) items.push("Confirm bed allocation");
  if (
    e.resources.ventilator ||
    e.resources.theatre ||
    e.resources.isolation ||
    e.resources.traumaBay ||
    e.facilities.length
  )
    items.push("Check equipment and facilities");
  for (const k of e.specialists) items.push(`Notify ${human(k)}`);
  if (e.blood) items.push("Confirm blood bank request");
  return [...new Set([...items, "Inform receiving team"])];
}
export function clock(t: number) {
  return new Date(t + 330 * minute).toISOString().slice(11, 19);
}
export function duration(ms: number) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
export function requests(s: Snapshot, h: string) {
  return s.reservations.filter((r) => r.hospitalId === h);
}
export function status(r: Reservation) {
  if (r.rejection) return "Rejected";
  if (r.state === "confirmed") return "Accepted";
  return human(r.state);
}
export function matches(query: string, ...fields: string[]) {
  return fields.join(" ").toLowerCase().includes(query.trim().toLowerCase());
}
export function units(e: Pick<EmergencyRequest, "resources">) {
  return Object.entries(e.resources)
    .map(([k, n]) => `${labels[k as keyof typeof labels]} × ${n}`)
    .join(", ");
}
export function needs(e: EmergencyRequest) {
  return [units(e), ...e.specialists.map(human), ...e.facilities.map(human), e.blood].filter(Boolean).join(" · ");
}
