import { corridors, minute, policy, reference } from "../../lib/goldenroute/constants";
import {
  type EmergencyRequest,
  facilities,
  groups,
  type Hospital,
  hospitalSchema,
  resources,
  type Snapshot,
  specialists,
} from "../../lib/goldenroute/model";

// Fictional names and approximate locality markers. Last fields are corridor index, free ICU, prep and age.
const sites = [
  ["Meridian Medical", "Kurla", 19.0726, 72.8845, 0, 0, 6, 2],
  ["Horizon Hospital", "Sion", 19.0434, 72.8633, 1, 3, 8, 1],
  ["Apex Medical", "Dadar", 19.018, 72.844, 2, 2, 12, 35],
  ["Unity Hospital", "Bandra", 19.055, 72.84, 3, 2, 25, 3],
  ["Carewell Medical", "Andheri", 19.1197, 72.8464, 4, 1, 5, 1],
  ["Summit Hospital", "Ghatkopar", 19.086, 72.908, 1, 4, 18, 2],
  ["Lifecrest Hospital", "Chembur", 19.052, 72.9, 6, 2, 10, 3],
  ["Prime Medical", "Powai", 19.119, 72.91, 4, 4, 9, 2],
  ["Cedar Arc Medical", "Vikhroli", 19.111, 72.928, 5, 2, 8, 24],
  ["Lumen Quay Hospital", "Mulund", 19.172, 72.956, 1, 3, 15, 4],
  ["North Ember Medical", "Thane", 19.205, 72.975, 5, 5, 14, 2],
  ["Mango Ridge Hospital", "Borivali", 19.23, 72.856, 3, 1, 12, 8],
  ["Silver Kite Medical", "Kandivali", 19.205, 72.85, 3, 0, 7, 4],
  ["Coral Lantern Hospital", "Malad", 19.187, 72.849, 3, 3, 10, 1],
  ["Orchid Compass Medical", "Goregaon", 19.161, 72.85, 3, 2, 9, 2],
  ["Amber Finch Hospital", "Santacruz", 19.081, 72.842, 3, 1, 20, 3],
  ["Willow Beacon Medical", "Parel", 19.004, 72.842, 2, 4, 6, 2],
  ["Harbour Pine Hospital", "Mumbai Central", 18.969, 72.82, 2, 2, 16, 1],
  ["Creek Iris Medical", "Vashi", 19.077, 72.998, 6, 5, 11, 1],
  ["Indigo Leaf Hospital", "Bhandup", 19.143, 72.938, 1, 2, 13, 2],
] as const;
const cities: Record<number, string> = { 11: "Thane", 19: "Navi Mumbai" };
const sources: Record<number, Hospital["source"]> = { 10: "none", 17: "phone", 15: "manual" };
export function createSnapshot(now = reference): Snapshot {
  const hospitals = sites.map(([name, locality, latitude, longitude, c, icu, preparation, age], i) => {
    const n = i + 1;
    const verified = [2, 5, 7, 11, 17, 19].includes(n);
    const updatedAt = now - age * minute;
    const counts = [2 + (n % 6), icu, n % 4, n % 3, n % 2, n % 3];
    return hospitalSchema.parse({
      id: `H${String(n).padStart(3, "0")}`,
      name,
      locality,
      city: cities[n] ?? "Mumbai",
      coordinates: { latitude, longitude },
      simulated: true,
      type: n % 2 ? "public" : "private",
      category: n % 3 ? "tertiary" : "general",
      open: n !== 13,
      suspended: n === 8,
      corridor: corridors[c],
      capacity: Object.fromEntries(
        resources.map((key, j) => [key, { total: [15, 8, 6, 4, 3, 4][j], available: counts[j] }]),
      ),
      specialists: Object.fromEntries(
        specialists.map((key, j) => {
          const onCall = n === 6 && j === 0;
          const reported = n === 9 ? "unknown" : "available";
          const unavailable = (n === 1 && j === 0) || (!verified && (n + j) % 4 === 0);
          return [
            key,
            {
              status: (onCall && "onCall") || (unavailable && "unavailable") || reported,
              confirmed: !unavailable && n !== 9,
              minutes: onCall ? 22 : 0,
            },
          ];
        }),
      ),
      facilities: Object.fromEntries(
        facilities.map((key, j) => {
          const installed = verified || (n + j) % 3 !== 0;
          return [
            key,
            { installed, status: installed && (verified || (n + j) % 7 !== 0) ? "available" : "unavailable" },
          ];
        }),
      ),
      blood: Object.fromEntries(
        groups.map((key, j) => {
          const reported = (n + j) % 3 === 0 ? "unavailable" : "available";
          return [key, (n + j) % 5 === 0 ? "unknown" : reported];
        }),
      ),
      preparation,
      workload: (preparation >= 16 && "high") || (preparation < 9 && "low") || "medium",
      updatedAt,
      confirmedAt: verified ? updatedAt : null,
      verified,
      source: sources[n] ?? "demoAPI",
      connected: n !== 10 && n !== 17,
    });
  });
  return {
    hospitals,
    settings: { now, traffic: "normal", conditions: {}, closed: [], offline: false, expiryMinutes: policy.expiry },
    alerts: [],
    reservations: [],
  };
}
export function sampleEmergency(site?: Hospital): EmergencyRequest {
  return {
    id: "E001",
    ambulanceId: "A01",
    locality: site?.locality ?? "Kurla",
    pickup: site?.coordinates ?? { latitude: 19.073, longitude: 72.885 },
    category: "Other emergency",
    priority: "urgent",
    ageGroup: "adult",
    createdAt: reference,
    resources: { icu: 1 },
    specialists: [],
    facilities: [],
    crewConfirmed: true,
    status: "active",
    simulated: true,
  };
}
