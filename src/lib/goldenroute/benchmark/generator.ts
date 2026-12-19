import { createSnapshot, sampleEmergency } from "../../../data/goldenroute/fixtures";
import { corridors, minute } from "../constants";
import { categories, type RecommendationInput, specialists } from "../model";
import { confirm, requestHold } from "../reservation";
export const conditions = ["Normal", "Peak", "Delays", "Scarcity", "Stale", "Specialists", "Monsoon", "Mixed"];
export const defaults = { count: 500, seed: 20261219, profile: "Balanced" };
export const sizes = [100, 250, 500, 1000];
export type Config = typeof defaults;
export function validate(c: Config) {
  if (
    !sizes.includes(c.count) ||
    !Number.isInteger(c.seed) ||
    c.seed < 0 ||
    c.seed > 4294967295 ||
    !["Balanced", ...conditions].includes(c.profile)
  )
    throw Error("Choose a listed profile, sample size and integer seed from 0 to 4294967295.");
}
export function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export function generate(config: Config, index: number) {
  validate(config);
  const condition = config.profile === "Balanced" ? conditions[index % conditions.length] : config.profile;
  const seed = (config.seed + Math.imul(index, 0x9e3779b1)) >>> 0;
  const rand = random(seed);
  const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
  const stress = (name: string) => condition === name || condition === "Mixed";
  let snapshot = createSnapshot();
  const { settings, hospitals } = snapshot;
  const site = pick(hospitals);
  const emergency = sampleEmergency(site);
  emergency.id = `B${String(index + 1).padStart(4, "0")}`;
  emergency.ambulanceId = `U${index + 1}`;
  emergency.category = pick(categories);
  emergency.pickup = {
    latitude: site.coordinates.latitude + (rand() - 0.5) * 0.016,
    longitude: site.coordinates.longitude + (rand() - 0.5) * 0.016,
  };
  emergency.resources = pick<typeof emergency.resources>([
    { icu: 1 },
    { emergencyBed: 1 },
    { icu: 1, ventilator: 1 },
    { theatre: 1 },
    { traumaBay: 1 },
    { emergencyBed: 1, ventilator: 1 },
  ]);
  if (stress("Specialists") || rand() < 0.2) emergency.specialists = [pick(specialists)];
  if (stress("Peak")) settings.traffic = "peak";
  if (stress("Monsoon")) {
    settings.traffic = "monsoon";
    settings.closed = [pick(corridors)];
  }
  for (const h of hospitals) {
    h.preparation = 3 + Math.floor(rand() * (stress("Delays") ? 43 : 14));
    const stale = rand() < (stress("Stale") ? 0.65 : 0.1);
    h.updatedAt = settings.now - minute * Math.floor(stale ? 16 + rand() * 25 : rand() * 6);
    h.verified = !stale;
    h.confirmedAt = stale ? null : h.updatedAt;
    h.suspended = rand() < 0.05;
    for (const key of Object.keys(emergency.resources) as (keyof typeof emergency.resources)[]) {
      const cap = h.capacity[key];
      cap.available = rand() < (stress("Scarcity") ? 0.75 : 0.15) ? 0 : Math.min(cap.total, 1 + Math.floor(rand() * 3));
    }
    for (const key of emergency.specialists) {
      const spec = h.specialists[key];
      if (rand() < (stress("Specialists") ? 0.65 : 0.2)) spec.status = "unavailable";
      else {
        spec.confirmed = true;
        spec.status = pick(["onCall", "available"] as const);
        spec.minutes = 5 + Math.floor(rand() * 36);
      }
    }
  }
  if (rand() < 0.4) {
    const h = pick(hospitals);
    const other = sampleEmergency(h);
    const pending = requestHold(snapshot, other, h.id);
    const result = confirm(pending, other, "R1");
    if (result.ok) snapshot = result.snapshot;
  }
  const input: RecommendationInput = { emergency, snapshot };
  return { input, condition, seed };
}
