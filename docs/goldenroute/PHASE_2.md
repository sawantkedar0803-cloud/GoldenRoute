# Phase 2 integration

GoldenRoute is academic decision support using fictional data. Crew and dispatcher retain authority. Never use real patient data or wait for the demo to confirm a destination.

## File map

- `src/lib/goldenroute/model.ts` defines Zod schemas and inferred types. EmergencyRequest contains fictional references, pickup, crew choices and explicit quantities. Hospital contains gross capacity, specialist, facility, blood and report state. Snapshot bundles hospitals, alerts, reservations and simulation settings.
- `constants.ts` controls the clock, corridor list and policy. `routing.ts` exposes haversine, localRoute, travel and RoutingProvider. Supply prefetched estimates as the optional second argument to recommend.
- `eligibility.ts` exposes eligibility and effectiveCapacity. `readiness.ts` exposes freshness and readiness. `recommendation.ts` validates, ranks and generates reasons, explanations and baselines. `reservation.ts` implements requestHold, confirm and expire for the store.
- `src/data/goldenroute/fixtures.ts` exports createSnapshot and sampleEmergency. `scenarios.ts` exports runScenario. The default simulation clock is noon IST on December 19, 2026. All timestamps are Unix milliseconds.
- `src/stores/goldenroute/goldenroute-store.ts` creates one in-memory Zustand vanilla store per demo. Mount once in a shared client provider. Use Zustand useStore selectors for results, snapshot, destinations and history. Avoid creating a store per screen or sharing mutable state on the server.
- `src/app/api/goldenroute/{hospitals,recommend}/route.ts` provide stateless HTTP access. `src/tests/goldenroute/engine.test.ts` runs under Node via the package.json test script.

## Run from the repository root

```powershell
npm.cmd run test:goldenroute
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run build
```

Use npm.cmd run dev if the local server is stopped. To replay the seed through both handlers in PowerShell, run

```powershell
$base = "http://localhost:3000/api/goldenroute"
$seed = Invoke-RestMethod "$base/hospitals"
$body = @{ emergency = $seed.emergency; snapshot = $seed.snapshot } | ConvertTo-Json -Depth 30
$result = Invoke-RestMethod "$base/recommend" -Method Post -ContentType "application/json" -Body $body
$result.primary.selectionExplanation
$result.backups | Select-Object hospitalId, estimatedReadyMinutes
```

GET returns simulated, source, snapshot and emergency. POST expects exactly RecommendationInput. For the active demo send the current store snapshot in place of the seed. A successful example has status OPTIONS_AVAILABLE, evaluated 20, primary H007 and first backup H002. NO_ELIGIBLE_HOSPITAL is also HTTP 200 with a null primary. HTTP 400 means malformed JSON. HTTP 422 returns error and issues with paths and messages.

## Client usage

```ts
import { createGoldenRouteStore } from "@/stores/goldenroute/goldenroute-store";
import { sampleEmergency } from "@/data/goldenroute/fixtures";

const store = createGoldenRouteStore();
const actions = store.getState();
const request = sampleEmergency();
actions.createEmergency(request);
const result = actions.evaluateHospitals(request.id);
const option = result.primary;
// Only after an explicit crew action
if (option) {
  actions.selectDestination(request.id, option.hospitalId);
  const holdId = actions.sendPreAlert(request.id, option.hospitalId);
  // Pass holdId to the simulated hospital operator for a separate decision.
}
```

Read store.getState() again after mutations. Results refresh automatically. sendPreAlert returns a reservation ID or undefined. acceptEmergency takes that ID and returns ok and reason. rejectEmergency takes emergency and hospital IDs. releaseReservation takes the reservation ID and an optional released, cancelled or completed state. updateHospitalResources takes a hospital ID and a patch. The third argument true explicitly re-verifies the whole report. Single specialist edits invalidate verification. Use updateSettings for traffic, closed corridors, offline mode and advancing now. expireReservations takes an absolute simulation timestamp. resetSimulation restores the seed. Reloading loses local changes.
