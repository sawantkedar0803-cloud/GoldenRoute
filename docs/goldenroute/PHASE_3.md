# Ambulance Console

Open /dashboard/ambulance. The console is a fictional academic simulation. Crew members choose priority, confirm resources and select the destination. Resource readiness is an estimate. Admission and treatment are never guaranteed.

## 60-second walkthrough

- 0–10 s — Start with the Kurla ICU demo, A01 and one ICU bed. Review the fictional case, tick confirmation and click Find Suitable Hospitals.
- 10–20 s — Show Lifecrest in Chembur. Travel takes 8 simulated minutes and preparation takes 10. Parallel work gives 10 minutes to readiness. Expand Why not the nearest hospital? to see Meridian has zero ICU beds.
- 20–30 s — Compare hospitals. Horizon is the first backup at 11 minutes. Close the dialog and use Fit all to inspect a marker.
- 30–40 s — Select Horizon, click Send Pre-Alert and confirm. Show the pending status. No bed is reserved.
- 40–50 s — Navigate to Overview and back using the sidebar. The pending request remains. Load Preparation advantage and explicitly replace the demo.
- 50–60 s — Confirm and match again. The controlled two-site simulation compares 7 minutes travel with 25 preparation against 12 travel with 8 preparation. The latter is estimated ready 13 minutes earlier.

## Implementation

The server page keeps the dashboard shell. Under ambulance/_components, ambulance-console coordinates the scenario toolbar and selection. emergency-form and controls handle pickup, case fields and crew review. hospitals renders candidates, explanations and alert history. dialogs handles comparison, details and pre-alert confirmation. route-map handles requests and status. map-client dynamically loads Leaflet with SSR disabled, custom markers and resize observation.

The dashboard layout mounts GoldenRouteProvider from @/stores/goldenroute/provider. One vanilla Zustand store and a separate form draft live for the lifetime of that layout. useDraft stores only editable simulation fields. useGoldenRoute(selector) subscribes to shared state. useGoldenRouteStore() returns the store API. A full reload starts again. Reset and load scenario replace the shared demo after a warning for active cases.

The shared scenarioSeed builder in src/data/goldenroute supplies editable cases and snapshots. The comparison fixture carries travel minutes keyed by hospital ID and original pickup. Moving pickup switches to normal local estimates. The UI always calls the Phase 2 engine via store actions. Traffic changes rerank. A flood closure blocks its corridor. An existing destination remains visible for crew review if it becomes unsuitable. Simulate offline flags reports for verification. Turn it off to restore simulated connectivity.

## Mapping and limits

Leaflet and React Leaflet display standard tiles with visible © OpenStreetMap contributors attribution. See https://www.openstreetmap.org/copyright. No bulk downloads or tile prefetch. Use provider-approved infrastructure before scaling.

The ranking uses Haversine direct distances, approximate road kilometres and configured travel factors. An OSRM public demo driving request for the focused route supplies geometry, road kilometres and standard driving duration for context. Only coordinates are included. The service provides no live traffic, emergency priority or flood validation. Requests are debounced and spaced, have a 6.5 second fetch timeout, ignore obsolete responses and cache successful routes in memory. The comparison fixture, simulated offline state and active closures suppress external route previews.

Road failures show retry and a dashed approximate connection. Tile failures leave an interactive schematic, local directory and retry. A loaded page can use local matching without internet. An offline cold start is unsupported. Times use the controlled simulation clock. GPS is optional and omitted. Use the searchable locality input, click or drag instead.

## Phase 4 handoff

Subscribe to snapshot.alerts and snapshot.reservations. Filter pending PreAlert records by hospitalId and join EmergencyRequest via emergencyId in emergencies. Resolve the pending Reservation by both IDs and state. Call acceptEmergency(reservation.id) and check its ok and reason. On refusal call rejectEmergency(emergencyId, hospitalId). This model records a generic rejection. Never treat destinations or reported availability as acceptance.

Use updateHospitalResources(hospitalId, patch, verifyFullReport) for gross capacity and updateSpecialistAvailability for a single edit. Use releaseReservation(id, state) and expireReservations(absoluteTimeMs) for lifecycle management. Access Hospital, EmergencyRequest, Snapshot, PreAlert and Reservation from @/lib/goldenroute/model and Recommendation and Candidate from @/lib/goldenroute/recommendation. Read results[emergencyId] and history after a change. Do not create another store or re-fetch the static API seed. Production needs authenticated server transactions and synchronisation.

## Verification

Run npm.cmd run test:goldenroute, npx.cmd tsc --noEmit, npm.cmd run lint and npm.cmd run build. The suite has 38 original tests and 25 console integration and route tests. All 63 passed. TypeScript and production build passed. Repository lint reports warnings in the installed shadcn skill examples and two pre-existing template files.

Separate headless Chrome checks covered light and dark views, matching, comparison, backup selection, pre-alert, sidebar navigation, collapsed sidebar, two-site comparison, reset, invalid requirements and no eligible destination. Viewports included 1920, 1536, 1366, 1280, 850 and 390 CSS pixels. Blocking both mapping services exercised local fallbacks. The screenshots directory contains light, kurla, comparison, pending, dark and mobile views.
