import { z } from "zod";

import { emergencySchema, resources, snapshotSchema } from "../../lib/goldenroute/model";
import { expire } from "../../lib/goldenroute/reservation";
export const storageKey = "goldenroute.session.v4";
export const eventSchema = z.object({
  at: z.int().nonnegative(),
  event: z.string(),
  hospitalId: z.string().optional(),
  emergencyId: z.string().optional(),
  reservationId: z.string().optional(),
});
const schema = z.object({
  version: z.literal(4),
  snapshot: snapshotSchema,
  emergencies: z.array(emergencySchema),
  destinations: z.record(z.string(), z.string()),
  history: z.array(eventSchema),
});
export type Data = Omit<z.infer<typeof schema>, "version">;
export function encode({ snapshot, emergencies, destinations, history }: Data) {
  return JSON.stringify({ version: 4, snapshot, emergencies, destinations, history });
}
export function decode(raw: string): Data {
  const data = schema.parse(JSON.parse(raw));
  const s = data.snapshot;
  const ids = new Set(data.emergencies.map((e) => e.id));
  const valid =
    ids.size === data.emergencies.length &&
    s.hospitals.length > 0 &&
    Object.entries(data.destinations).every(([id, h]) => ids.has(id) && s.hospitals.some((site) => site.id === h));
  if (!valid || s.alerts.some((a) => !ids.has(a.emergencyId))) throw Error("Invalid references");
  for (const r of s.reservations) {
    const e = data.emergencies.find((item) => item.id === r.emergencyId);
    if (!e || r.request?.id !== e.id || (r.restoredAt != null && r.state !== "completed"))
      throw Error("Invalid record");
    if (r.state === "pending" || r.state === "confirmed") {
      const active = s.alerts.find((a) => a.emergencyId === r.emergencyId && a.hospitalId === r.hospitalId);
      if (
        !active ||
        active.state !== (r.state === "pending" ? "pending" : "accepted") ||
        resources.some((k) => e.resources[k] !== r.resources[k]) ||
        e.status === "completed" ||
        e.status === "cancelled"
      )
        throw Error("Invalid hold");
    }
  }
  return { snapshot: expire(s), emergencies: data.emergencies, destinations: data.destinations, history: data.history };
}
