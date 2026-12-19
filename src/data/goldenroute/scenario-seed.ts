import { createSnapshot, sampleEmergency } from "./fixtures";

export const demos = [
  [1, "Kurla ICU", "Check why the nearest hospital cannot provide an ICU bed."],
  [2, "Preparation advantage", "Controlled comparison of two hospitals. Compare preparation with travel."],
  [3, "Stale information", "Check the age of the Dadar resource report."],
  [6, "Peak traffic", "Peak traffic with severe congestion on Sion-Panvel."],
  [5, "Monsoon flooding", "Waterlogging closes the Kurla corridor."],
  [8, "No eligible hospital", "Capacity stress test with nine requested ICU beds."],
] as const;
export function scenarioSeed(number: number) {
  const snapshot = createSnapshot();
  const sites = snapshot.hospitals;
  const conflictSite = [4, 10].includes(number) ? sites[4] : undefined;
  const emergency = sampleEmergency(number === 3 ? sites[2] : conflictSite);
  if (number === 2) {
    snapshot.hospitals = sites.filter((h) => ["H004", "H002"].includes(h.id));
    snapshot.settings.comparison = { pickup: emergency.pickup, minutes: { H004: 7, H002: 12 } };
  }
  if (number === 5) {
    emergency.resources = { emergencyBed: 1 };
    snapshot.settings.closed = ["Kurla"];
  }
  if (number === 6) {
    snapshot.settings.traffic = "peak";
    snapshot.settings.conditions = { "Sion-Panvel": "severe" };
  }
  if (number === 8) emergency.resources = { icu: 9 };
  return { snapshot, emergency };
}
export type Draft = {
  request: ReturnType<typeof sampleEmergency>;
  confirmed: boolean;
  dirty: boolean;
  scenario: number;
};
export function newDraft(scenario = 1): Draft {
  const request = scenarioSeed(scenario).emergency;
  if (!scenario) request.resources = {};
  return { request, confirmed: false, dirty: true, scenario };
}
export function editDraft(d: Draft, patch: Partial<Draft["request"]>): Draft {
  return { ...d, request: { ...d.request, ...patch }, dirty: true, confirmed: false };
}
