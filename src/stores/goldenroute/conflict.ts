import { scenarioSeed } from "../../data/goldenroute/scenario-seed";
import type { createGoldenRouteStore } from "./goldenroute-store";

export function loadConflict(store: ReturnType<typeof createGoldenRouteStore>) {
  const a = store.getState();
  const { snapshot, emergency } = scenarioSeed(4);
  a.resetSimulation(snapshot);
  for (const e of [emergency, { ...emergency, id: "E002", ambulanceId: "A02" }]) {
    a.createEmergency(e);
    a.selectDestination(e.id, "H005");
    a.sendPreAlert(e.id, "H005");
  }
}
