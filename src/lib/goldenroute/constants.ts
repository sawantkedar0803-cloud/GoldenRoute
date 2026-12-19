export const policy = {
  fresh: 5,
  stale: 15,
  expiry: 15,
  roadFactor: 1.35,
  speed: 32,
  traffic: { normal: 1, moderate: 1.3, peak: 1.8, severe: 2.6, monsoon: 2.1 },
};
export const minute = 60000;
export const reference = Date.parse("2026-12-19T12:00:00+05:30");
export const corridors = [
  "Kurla",
  "LBS Marg",
  "Hindmata",
  "Western Express Highway",
  "JVLR",
  "Eastern Express Highway",
  "Sion-Panvel",
] as const;
