import { z } from "zod";

import { corridors } from "./constants";

export const resources = ["emergencyBed", "icu", "ventilator", "traumaBay", "theatre", "isolation"] as const;
export const specialists = [
  "cardiologist",
  "neurologist",
  "neurosurgeon",
  "traumaSurgeon",
  "orthopaedic",
  "generalSurgeon",
  "obstetrician",
  "paediatrician",
  "anaesthesiologist",
  "burnsSpecialist",
] as const;
export const facilities = [
  "CT",
  "MRI",
  "cathLab",
  "stroke",
  "trauma",
  "burns",
  "maternity",
  "paediatric",
  "bloodBank",
] as const;
export const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const categories = [
  "Cardiac emergency",
  "Suspected stroke",
  "Major trauma",
  "Road traffic accident",
  "Respiratory emergency",
  "Burns",
  "Obstetric emergency",
  "Paediatric emergency",
  "Fracture",
  "Other emergency",
] as const;
const count = z.int().nonnegative();
const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);
const label = z.string().trim().min(1).max(100);
const time = count.max(8640000000000000);
const status = z.enum(["available", "unavailable", "unknown"]);
export const point = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type Point = z.infer<typeof point>;
const quantities = z.partialRecord(z.enum(resources), z.int().positive());
export type Quantities = z.infer<typeof quantities>;
export const hospitalSchema = z.strictObject({
  id,
  name: label,
  locality: label,
  city: label,
  coordinates: point,
  category: z.enum(["general", "tertiary"]),
  type: z.enum(["public", "private"]),
  simulated: z.literal(true),
  open: z.boolean(),
  suspended: z.boolean(),
  corridor: z.enum(corridors),
  capacity: z.record(
    z.enum(resources),
    z
      .strictObject({ total: count, available: count.nullish() })
      .refine((c) => c.available == null || c.available <= c.total, "Availability exceeds total"),
  ),
  specialists: z.record(
    z.enum(specialists),
    z.strictObject({
      status: z.enum(["available", "onCall", "unavailable", "unknown"]),
      confirmed: z.boolean(),
      minutes: count.nullable(),
    }),
  ),
  facilities: z.record(z.enum(facilities), z.strictObject({ installed: z.boolean(), status })),
  blood: z.record(z.enum(groups), status),
  preparation: count,
  workload: z.enum(["low", "medium", "high"]),
  updatedAt: z.number().nullish(),
  confirmedAt: z.number().nullish(),
  verified: z.boolean(),
  source: z.enum(["demoAPI", "manual", "phone", "none"]),
  connected: z.boolean(),
});
export type Hospital = z.infer<typeof hospitalSchema>;
export const emergencySchema = z
  .strictObject({
    id,
    ambulanceId: id,
    locality: label,
    pickup: point,
    category: z.enum(categories),
    ageGroup: z.enum(["child", "adult", "older", "unknown"]),
    priority: z.enum(["critical", "urgent", "standard"]),
    createdAt: time,
    resources: quantities,
    specialists: z.array(z.enum(specialists)).max(10),
    facilities: z.array(z.enum(facilities)).max(9),
    blood: z.enum(groups).optional(),
    crewConfirmed: z.literal(true),
    notes: z.string().max(300).optional(),
    status: z.enum(["active", "transport", "completed", "cancelled"]),
    simulated: z.literal(true),
  })
  .refine(
    (e) => Object.keys(e.resources).length + e.specialists.length + e.facilities.length > 0 || !!e.blood,
    "Confirm at least one requirement",
  );
export type EmergencyRequest = z.infer<typeof emergencySchema>;
const traffic = z.enum(["normal", "moderate", "peak", "severe", "monsoon"]);
export const settingsSchema = z.strictObject({
  now: time,
  traffic,
  offline: z.boolean(),
  closed: z.array(z.enum(corridors)),
  conditions: z.partialRecord(z.enum(corridors), traffic),
  expiryMinutes: z.int().positive().max(1440),
  comparison: z.strictObject({ pickup: point, minutes: z.record(z.string(), count) }).optional(),
});
export type SimulationSettings = z.infer<typeof settingsSchema>;
export const reservationSchema = z
  .strictObject({
    id,
    emergencyId: id,
    hospitalId: id,
    resources: quantities,
    createdAt: time,
    confirmedAt: time.nullable(),
    expiresAt: time,
    request: emergencySchema.optional(),
    preparation: z.enum(["Pending", "Preparing", "Ready to receive"]).optional(),
    tasks: z.array(z.string().max(100)).optional(),
    arrivedAt: time.optional(),
    completedAt: time.optional(),
    restoredAt: time.optional(),
    rejection: z.string().max(260).optional(),
    decidedAt: time.optional(),
    state: z.enum(["pending", "confirmed", "released", "expired", "cancelled", "completed"]),
  })
  .refine(
    (r) =>
      r.expiresAt > r.createdAt &&
      (!(r.state === "confirmed" || r.state === "completed") ||
        (r.confirmedAt !== null && r.confirmedAt >= r.createdAt && r.confirmedAt < r.expiresAt)),
    "Invalid reservation times",
  );
export type Reservation = z.infer<typeof reservationSchema>;
export const alertSchema = z.strictObject({
  emergencyId: id,
  hospitalId: id,
  state: z.enum(["pending", "accepted", "rejected"]),
  at: time,
  delay: count,
  reason: z.string().max(260).optional(),
});
export type PreAlert = z.infer<typeof alertSchema>;
export const snapshotSchema = z
  .strictObject({
    hospitals: z.array(hospitalSchema).max(100),
    settings: settingsSchema,
    reservations: z.array(reservationSchema).max(1000),
    alerts: z.array(alertSchema).max(1000),
  })
  .superRefine((s, ctx) => {
    const hospitals = new Set(s.hospitals.map((h) => h.id));
    const invalid = (message: string) => ctx.addIssue({ code: "custom", message });
    if (
      hospitals.size !== s.hospitals.length ||
      new Set(s.reservations.map((r) => r.id)).size !== s.reservations.length
    )
      invalid("Duplicate ID");
    for (const entry of [...s.alerts, ...s.reservations])
      if (!hospitals.has(entry.hospitalId)) invalid("Unknown hospital");
    const pairs = new Set<string>();
    for (const a of s.alerts) {
      const pair = `${a.emergencyId}:${a.hospitalId}`;
      if (pairs.has(pair)) invalid("Duplicate alert");
      pairs.add(pair);
    }
    const active = new Set<string>();
    for (const r of s.reservations) {
      if (r.state !== "confirmed" || (r.arrivedAt == null && r.expiresAt <= s.settings.now)) continue;
      if (active.has(r.emergencyId)) invalid("Duplicate active reservation");
      active.add(r.emergencyId);
    }
    if (
      s.alerts.some((a) => a.at > s.settings.now) ||
      s.reservations.some((r) => (r.confirmedAt ?? r.createdAt) > s.settings.now)
    )
      invalid("Future event");
  });
export type Snapshot = z.infer<typeof snapshotSchema>;
export const inputSchema = z
  .strictObject({ emergency: emergencySchema, snapshot: snapshotSchema })
  .refine(
    ({ emergency: e, snapshot: s }) => e.createdAt <= s.settings.now && ["active", "transport"].includes(e.status),
    "A current active emergency is required",
  );
export type RecommendationInput = z.infer<typeof inputSchema>;
