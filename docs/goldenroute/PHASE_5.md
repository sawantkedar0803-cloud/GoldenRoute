# Emergency Control Room

Use /dashboard/control-room in the same tab as the other dashboards. This is a fictional Mumbai coordination exercise. All priorities and requirements are fixture or crew inputs. Alert severities describe coordination problems. They have no clinical meaning.

## Sixty-second walkthrough

- **0–10 s** Select Load Network Demo and confirm replacement. Show seven active cases, seven assigned crews, 13 current reports out of 20 and five cases needing attention.
- **10–20 s** Review the first critical alert. E004 has the last Carewell ICU bed. E005 remains pending. Compare alternatives, then close the dialog and acknowledge. The conflict stays visible.
- **20–30 s** Inspect E003 for the rejection and alternatives. Show E006 blocked by the simulated Hindmata flood. Change the closure to LBS Marg. The warning moves to E002 and its reservation remains confirmed.
- **30–45 s** Open E001, then Open Hospital Dashboard. Review Lifecrest's pending request and explicitly accept and reserve. Return through the sidebar to see pending drop from three to two.
- **45–55 s** Advance three times by five minutes. Review expiry events under Activity Timeline. Older reports now need verification.
- **55–60 s** Open Overview to show the same counts and exportable records. Reset Demo in Control Room returns to the initial paused network.

## Architecture and calculations

The server page mounts the route-local client dashboard. Leaflet loads client-side. The shared layout provider owns the only live Zustand store. The demo builds a disposable replay through the same store actions and imports one validated snapshot so a failed replay cannot partially replace the session. It contains eight fictional crews with one ICU requirement each, three pending requests, two confirmed reservations, one decline, one uncommitted case near a stale Dadar report and one Thane handover. The scenario starts paused at 12:03 IST. Only explicit user confirmation replaces the session. No live request is automatically accepted.

src/lib/goldenroute/network.ts joins emergencies, current recommendations, destinations and reservations. Count active and transport once per case. Count distinct assigned ambulance IDs and treat represented crews without an active case as available. Count pending and confirmed records separately, distinct accepted cases and historical rejections. Completed and cancelled cases leave active counts. A completed handover keeps resources occupied until explicit restoration. Use effectiveCapacity without a case exemption for free quantities. Unknown counts contribute no units and are shown separately. Last-reported totals include stale and suspended sites and cannot establish suitability. Fresh and verified count as reporting. Other sites require verification. Intake suspension is independent.

Cases needing attention are unique active IDs on unresolved issues, including acknowledged ones. Manual coordination counts active cases without a primary. Mean trip minutes use eligible selected routes with valid estimates. Missing averages display a dash. Arrival is a simulation estimate anchored to request creation or case creation, without a vehicle position feed. Overview uses the same selectors and metric cards. It counts history entries in populated minute buckets and waits for two buckets before plotting. Search filters both the records and CSV.

## Coordination policy

- Critical alerts cover loss of all eligible candidates, closed routes, interruption of the hospital feed and reservation conflicts. High alerts cover rejection, expired requests, imminent expiry and other mandatory resource changes.
- Attention covers unanswered requests at three simulated minutes, verification needs and grouped reporting sites with no free ICU. Stale reports are grouped as information. The three-minute response and expiry warning windows in network.ts are demo assumptions. Actual expiration uses the existing reservation deadlines.
- Alert identity combines type, emergency, hospital and reservation as applicable. Acknowledgement records the simulation timestamp without removing the issue. Correcting the condition marks it resolved. Recurrence starts a new detection time. The resolved view shows the latest cleared state per key. The history is illustrative and resets with the scenario.
- Review opens case or hospital details. Verification requests create shared events and a Hospital Dashboard prompt. Only hospital verification updates the report. Route changes never select replacements, send requests or revoke holds. Hospital links validate snapshot IDs and ambulance links select the saved case in the provider. The sidebar can start an unsaved draft with unused references.

## Time and storage

A single dashboard provider interval advances one simulated second per callback while running. Manual steps work while paused. No catch-up runs for elapsed wall time, throttled tabs or reloads. Changes run expiry, freshness, preparation and alert calculations. Local estimates are cached per store by coordinates, hospital and applicable traffic or comparison inputs. The network map makes no road API calls. Pickups combine crew and case markers at the same coordinates. Dashed links are approximate. Flood markers denote affected hospital corridors. OSM tiles need connectivity. Marker and table review remain available if tiles fail.

Validated sessionStorage v4 restores submitted records, time, running state, alert tracking and history in one tab. Older v4 sessions default to paused with fresh tracking. Draft edits, open dialogs and viewport state are transient. Storage failure or invalid data triggers a warning. There is no cross-device sync, authenticated hospital feed, GPS or real traffic.

## Verification and handoff

Run npm.cmd run test:goldenroute, npx.cmd tsc --noEmit, scoped Biome checks and npm.cmd run build. Browser evidence is in screenshots/control-room-*.png and screenshots/overview-dynamic.png. The template can request a missing /favicon.ico during navigation.

Phase 6 can consume network(), timeline(), the existing snapshot and engine baselines. Replay through store actions and keep scenario runs separate from current history. Record comparable timings before calculating differences and keep missing values explicit. Multi-device use would need authenticated server-side transactions, authoritative time, durable history and concurrency controls. No backend is included.

Before hosting, review vercel.json. Its ignore command exits successfully to skip builds and its permanent wildcard redirect sends other hosts to studio-admin.arhamkhnz.com. The inherited deploy script targets Cloudflare. No hosting changes were made.
