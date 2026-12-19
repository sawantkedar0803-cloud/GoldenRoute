# Hospital Dashboard

Open /dashboard/hospital in the **same tab** as /dashboard/ambulance. These are fictional operations in an academic prototype. The selector has no access controls. Use only fictional notes. No admission, clinical outcome or real dispatch is implied.

## 90-second demonstration

1. **0–15 seconds.** Reset the Ambulance Console to Kurla ICU. Review and confirm the case. Match hospitals and choose Lifecrest. Send and confirm the pre-alert.
2. **15–30 seconds.** Follow Hospital Dashboard in the sidebar. The first pending hospital is selected on entry. Show E001, A01, two free ICU beds and zero held. Open Review request and compare the requirement with free capacity.
3. **30–45 seconds.** Select Accept and Reserve and confirm. One ICU bed is held and one remains free. Return to Ambulance Console and reload. The confirmation and remaining simulated duration survive.
4. **45–65 seconds.** Return to Hospital Dashboard, Reservations, View details. Check the four logistical tasks. Mark Ready to receive, mark arrival and confirm. Reopen details and complete handover. Show the occupied bed and Activity History.
5. **65–90 seconds.** Load ICU Conflict Demo and confirm replacement. Accept E001 at Carewell. Attempt E002. The second request cannot take the same bed. Open the crew option to see the next eligible hospital. The crew can cancel the pending pre-alert, then choose and contact another hospital.

For a rejection demonstration, repeat the Kurla request and explicitly decline for Preparation delay. The crew sees the recorded explanation and Horizon as the next option. A rejection does not contact a backup.

## Dashboard structure

The server page mounts hospital-dashboard in the route's _components directory. It contains the hospital selector, metrics, tabs, simulation clock and confirmation dialogs. Search by hospital ID, name or locality and choose the matching option. Changing hospital keeps all other records. Cancel or save pending edits before switching. Filters include completed cases, which leave the default incoming list after handover.

queue renders the inbox, reservations and history from the shared snapshot. review uses current state for each decision, including the availability table and checklist. resources validates gross capacity, specialist mobilisation, facilities, blood groups, feed state and intake. The operator must explicitly verify the full report. A partial change leaves the prior full-report timestamp and invalidates verification. Unknown resources remain unknown. Use Verify Availability after saving. The original Phase 2 freshness thresholds still apply.

## State and capacity

The dashboard-level GoldenRouteProvider owns a single vanilla Zustand store. Both views use the same records. A pending pre-alert stores the fictional request as sent. Accepting rechecks the pending alert, requirements, hospital eligibility and free quantities synchronously. Confirmation marks the emergency in transport and cancels competing pending requests for that case. Repeated acceptance does not allocate again. Failed attempts record a conflict without changing holdings. Rejection requires a reason in the UI and stores it on the alert and historical request. Confirmed holds have separate release and cancellation actions.

Reported availability is gross of local reservations and completed handovers. Effective free capacity subtracts active holds and uncleared occupancy once, with a floor of zero. The accepted emergency can count its own hold. A conflicting report keeps the commitment and flags the case. Review and correct the report, or explicitly release a pre-arrival hold. Released, cancelled or expired holds stop consuming resources. Arrival protects a hold against expiry. Handover closes the emergency and keeps the capacity occupied. Restore occupied capacity explicitly in Reservations only after simulated release. Blood and specialist availability are categorical checks.

Preparation starts pending. The checklist derives logistical tasks from confirmed needs. Completing tasks allows a separate Ready to receive action. This records operational readiness only. The crew sees progress, arrival and handover state. The history is a local event log, unsuitable for production audit.

## Storage and clock

sessionStorage key goldenroute.session.v4 contains a version, snapshot, emergencies, destinations and history. The .case key tracks the selected crew case. On client mount, session.ts validates the data, checks references and processes expiry using the saved clock. Recommendations are recalculated. Invalid data falls back to the demo with a warning. Storage failures leave an in-memory session. Reset Demo replaces records after confirmation. Unsubmitted edits and UI filters are transient. A tab is isolated from other tabs and devices. Do not rely on recovery after closing it.

The initial simulation time is noon IST. +1 min and +15 min advance the shared time. Run clock advances one simulated second per interval while the hospital screen is mounted. Navigation or reload pauses ticking. No wall-clock comparison with the historical fixture is made. The default 15-minute request and hold durations are illustrative policies. Reports can require renewed verification before holds expire.

## Phase 5 integration contract

Import useGoldenRoute(selector) and useGoldenRouteStore() from @/stores/goldenroute/provider. Subscribe to snapshot.hospitals, snapshot.settings, snapshot.alerts, snapshot.reservations, emergencies, ambulances, destinations, results and history. Join by hospitalId, emergencyId and reservation id. Use the domain types in @/lib/goldenroute/model and candidates or ranked from @/lib/goldenroute/recommendation. For free counts use effectiveCapacity(hospital, snapshot) from @/lib/goldenroute/eligibility. Pass emergencyId only when checking the case's own allocation.

Actions include createEmergency, updateEmergency, evaluateHospitals, selectDestination, sendPreAlert, acceptEmergency, rejectEmergency, updatePreparation, markArrived, releaseReservation, restoreOccupancy, updateHospitalResources, updateSpecialistAvailability, verifyAvailability, updateSettings, expireReservations and resetSimulation. Use the IDs and signatures in goldenroute-store.ts. Do not instantiate a second store. A real multi-operator system needs authenticated backend transactions, durable events and authoritative time.

## Validation

Use npm.cmd run test:goldenroute, npx.cmd tsc --noEmit and npm.cmd run build. Browser checks used headless Chrome against the running development server. Screenshots are in screenshots/hospital-*.png. Browser tests covered acceptance, decline, conflict, capacity change, handover, reset, reload and responsive views. Clock expiry and bad saved data are tested in the deterministic suite.
