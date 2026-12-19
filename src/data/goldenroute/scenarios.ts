import { recommend } from "../../lib/goldenroute/recommendation";
import { createGoldenRouteStore } from "../../stores/goldenroute/goldenroute-store";
import { scenarioSeed } from "./scenario-seed";

export const scenarios = [
  "Nearest failure",
  "Parallel preparation",
  "Stale report",
  "ICU conflict",
  "Kurla flooding",
  "Peak traffic",
  "Rejection",
  "No eligible destination",
  "Offline",
  "Pre-alert update",
] as const;

export function runScenario(number: number) {
  if (!Number.isInteger(number) || !scenarios[number - 1]) throw new Error("Choose scenario 1 to 10");
  const store = createGoldenRouteStore();
  const actions = store.getState();
  const seed = scenarioSeed(number);
  const first = seed.emergency;
  actions.createEmergency(first);
  const before = actions.evaluateHospitals(first.id);
  let after = before;
  const confirmations: { ok: boolean; reason: string }[] = [];
  let emergency = first;
  switch (number) {
    case 2: {
      after = recommend(seed);
      break;
    }
    case 4:
    case 10: {
      const second = { ...first, id: "E002", ambulanceId: "A02" };
      const a = actions.sendPreAlert(first.id, "H005");
      if (number === 4) actions.createEmergency(second);
      const b = number === 4 ? actions.sendPreAlert(second.id, "H005") : undefined;
      if (a) confirmations.push(actions.acceptEmergency(a));
      if (b) confirmations.push(actions.acceptEmergency(b));
      if (number === 10) actions.createEmergency(second);
      emergency = second;
      break;
    }
    case 5:
    case 6:
      actions.updateSettings(seed.snapshot.settings);
      break;
    case 7:
      if (before.primary) {
        actions.sendPreAlert(first.id, before.primary.hospitalId);
        actions.rejectEmergency(first.id, before.primary.hospitalId);
      }
      break;
    case 9:
      actions.updateSettings({ offline: true });
      break;
  }
  if (number !== 2) after = actions.evaluateHospitals(emergency.id);
  return { name: scenarios[number - 1], emergency, before, after, confirmations, history: store.getState().history };
}
