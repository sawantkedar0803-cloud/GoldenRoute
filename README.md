# GoldenRoute AI

**The Right Hospital. Ready Before Arrival.**

GoldenRoute is an academic emergency facility recommendation prototype for comparing fictional hospital resource readiness and sending simulated pre-alerts. It is designed for Mumbai ambulance crews, hospital operators and dispatch coordinators in a controlled demonstration environment.

> [!IMPORTANT]
> GoldenRoute is a synthetic academic prototype. It must never be used for real dispatch, clinical decisions, patient triage or emergency response.

## Problem

A geographically nearest hospital is not necessarily the earliest eligible destination. A nearby site may lack the required bed, specialist, facility or blood group, have stale availability reports, be closed to intake or require a long preparation period.

GoldenRoute evaluates the full decision rather than selecting the closest point:

- Does the hospital meet the crew-confirmed mandatory requirements?
- Is the hospital report fresh or explicitly verified?
- Is the route reachable under the simulated traffic and closure settings?
- How long will travel take?
- How much preparation or specialist mobilisation remains?
- Which eligible destination has the earliest estimated parallel readiness?

## Proposed solution

GoldenRoute compares eligible hospitals using a deterministic, explainable model. It minimizes estimated readiness time:

```text
estimated readiness = max(travel, remaining preparation, remaining specialist mobilisation)
```

The engine records why each hospital is ranked, excluded or requires verification. A crew can inspect candidates, compare alternatives and send a simulated pre-alert without treating the output as admission or clinical approval.

## Core differentiators

- Crew-confirmed requirements are validated before matching.
- Mandatory resource, facility, blood and specialist checks are enforced.
- Freshness and explicit verification are separated from resource availability.
- Parallel preparation is modeled instead of adding travel and preparation times.
- Eligibility, readiness and route explanations are returned with each candidate.
- The operational dashboard, hospital workflow, control room and benchmark screens share one local Zustand store.
- The benchmark uses reproducible synthetic fixtures and freezes choices before uncertainty trials.
- The prototype has no live hospital feed, shared backend or authenticated multi-device allocation.

## Application modules

| Module | Purpose |
|---|---|
| Overview | Shared operational metrics, event history and searchable emergency records with CSV export |
| Ambulance Console | Editable fictional cases, crew confirmation, hospital matching, map review, comparison and simulated pre-alerts |
| Hospital Dashboard | Incoming requests, availability review, reservation conflicts, preparation, arrival, handover and occupancy restoration |
| Emergency Control Room | Shared simulation clock, network metrics, operational alerts, routing disruption and replay |
| Simulation Lab | Curated scenarios, benchmark experiment controls, uncertainty analysis and reservation stress tests |
| Performance Analytics | Reproducible synthetic benchmark charts, tables, case traces and exports |

## Architecture

```mermaid
flowchart LR
    Crew[Ambulance Console] --> Provider[Shared GoldenRoute Provider]
    Hospital[Hospital Dashboard] --> Provider
    Control[Emergency Control Room] --> Provider
    Provider --> Store[Vanilla Zustand Store]
    Store --> Engine[Recommendation Engine]
    Engine --> Model[Zod Models and Policy]
    Engine --> Routing[Local Travel and Optional Road Preview]
    Engine --> Readiness[Eligibility, Freshness and Readiness]
    Store --> Session[Validated sessionStorage]
    API[Stateless API Handlers] --> Engine
    Lab[Simulation Lab] --> Benchmark[Reproducible Benchmark]
    Benchmark --> Analytics[Performance Analytics]
```

The dashboard layout mounts one `GoldenRouteProvider`. Route-local client components subscribe to that provider. The recommendation engine is also available through stateless API handlers and direct Node tests.

## Recommendation algorithm

The engine:

1. Validates the emergency and snapshot.
2. Expire old requests and holds.
3. Evaluates every unique hospital.
4. Checks mandatory resource quantities, facilities, blood group and specialist availability.
5. Applies report freshness or explicit verification rules.
6. Estimates reachable travel under the configured traffic and corridor policy.
7. Calculates remaining preparation and specialist mobilisation.
8. Ranks eligible reachable hospitals by estimated readiness.
9. Returns a primary, up to two backups, remaining options and exception groups.

### Mandatory eligibility and freshness

A hospital is not eligible when a confirmed mandatory shortage, rejection, permanent capability absence or unresolved requirement prevents matching. Report age is handled separately:

- Fresh reports qualify.
- Older reports require explicit verification.
- Stale reports cannot rank.
- Missing, invalid or future report timestamps cannot qualify.
- Offline mode retains cached timestamps but prevents ranking until verification.

These checks are independent from the local reservation hold model.

### Parallel preparation

The engine estimates readiness using the maximum of travel, remaining preparation and remaining specialist mobilisation. It does not add those durations. After acknowledgement, elapsed simulation time reduces the remaining preparation and mobilisation values.

For example:

- Travel 7 minutes, preparation 25 minutes → estimated readiness 25 minutes.
- Travel 12 minutes, preparation 8 minutes → estimated readiness 12 minutes.

### Explainable outputs

Ranked candidates include:

- Hospital identity and locality
- Estimated travel and readiness
- Preparation and mobilisation values
- Freshness or verification status
- Selection explanation
- Exclusion or verification explanation
- Disruption warnings

The UI also exposes baseline comparisons, so crews can inspect why a geographically nearer or travel-shorter site was not selected.

## Operational workflows

### Reservations and hospital operations

Pending pre-alerts do not consume capacity. A hospital operator can explicitly accept and reserve a request. Acceptance rechecks eligibility and available capacity synchronously. Confirmed holds consume free capacity until release, cancellation, expiry or completed handover.

Completed handovers keep capacity occupied until explicit restoration. Hospital operators can update gross resources, verify reports, review conflicts, mark readiness, record arrival and complete handover.

This is a local simulation. It does not provide atomic server-side allocation or cross-device concurrency.

### Emergency Control Room

The Control Room joins emergencies, recommendations, hospital reports and reservations. It displays active cases, ambulance coverage, hospital availability, pending requests, operational alerts and activity history.

The shared simulation clock advances only while the relevant provider is mounted. It uses controlled simulation time rather than wall-clock catch-up.

### Simulation Lab and Performance Analytics

The Simulation Lab provides curated scenarios and benchmark controls. Performance Analytics displays the reproducible synthetic experiment, paired readiness differences, uncertainty trials, reservation stress and case traces.

Benchmark browser results are isolated from the operational session and clear on reload. Existing benchmark evidence is stored in `docs/goldenroute/results`.

## Technology stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- shadcn/ui with Radix primitives
- Zustand
- Zod
- Leaflet and React Leaflet
- Recharts
- Biome
- Husky
- ts-node

## Local installation

Use Node.js and npm. The repository currently uses npm.

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

The project also supports `npm.cmd` on Windows:

```powershell
npm.cmd install
npm.cmd run dev
```

## Testing and validation

Run the GoldenRoute regression suite:

```powershell
npm.cmd run test:goldenroute
```

Run the local TypeScript compiler:

```powershell
npx.cmd tsc --noEmit
```

Run lint and repository checks:

```powershell
npm.cmd run lint
npm.cmd run check
```

Run a production build:

```powershell
npm.cmd run build
```

The repository currently reports 173 GoldenRoute regression tests.

## Reproducible benchmark

The authoritative benchmark source is:

- `docs/goldenroute/BENCHMARK_RESULTS.md`
- `docs/goldenroute/EXPERIMENT_METHODOLOGY.md`

Run the benchmark with the repository script:

```powershell
npm.cmd run benchmark:goldenroute
```

This command regenerates benchmark documentation and result files. It is not needed for normal application use and must not be used to overwrite existing evidence without an explicit request.

## Verified synthetic experiment

The existing GR6.1 experiment used:

- 500 independent synthetic cases
- Seed `20261219`
- Balanced profile
- 20 fictional sites per case

The source evidence reports:

- 448 eligible GoldenRoute selections and 52 abstentions.
- 178 geographical baseline requirement mismatches in 500 cases, or 35.6%.
- A 2.45-minute mean estimated readiness advantage over nearest eligible across 448 paired cases.
- Approximately 12.56% relative improvement in mean estimated readiness across those 448 pairs.
- 347 ties in the nearest-eligible comparison.
- GoldenRoute was later in 10 of 448 paired cases under combined travel and preparation uncertainty.

The 500-case denominator is the complete synthetic sample. The 448-case denominator is the paired eligible subset. These figures describe synthetic decisions only.

## Offline behavior

The application can perform local matching and ranking after the application has loaded. It uses a validated local session and can retain submitted cases and operation history in the same tab.

External services are optional:

- OpenStreetMap tiles provide the visual map.
- A public OSRM road preview can provide contextual road geometry.
- Tile or road failure leaves a schematic map and local hospital directory.

A cold start without the application bundle is not fully offline. External map tiles and road previews require internet.

## Known limitations

- No live hospital feed or real-time traffic feed is implemented.
- No authenticated shared backend exists.
- No atomic server-side allocation or distributed transaction guarantee exists.
- No GPS, real ambulance position or authoritative clock is implemented.
- Session persistence is tab-local and uses `sessionStorage`.
- The benchmark uses selected synthetic assumptions and one seed.
- The experiment does not establish clinical benefit, survival, actual Mumbai performance or guaranteed readiness.
- The reservation stress exercise is sequential and local.

## Deployment metadata

The application supports a configurable canonical site URL:

```text
SITE_URL=https://your-configured-domain.example
```

`SITE_URL` must be a valid absolute HTTP(S) URL. On Vercel, `VERCEL_PROJECT_PRODUCTION_URL` or `VERCEL_URL` is used automatically when `SITE_URL` is absent. The final production domain is intentionally not invented in this repository.

Local development uses `http://localhost:3000`. A local production build without a configured URL uses the reserved `https://example.invalid` metadata placeholder and must not be deployed. The deployment environment must configure the canonical URL before release.

The repository includes `.env.example` for this optional setting. It contains no credentials or secrets.

## Safety disclaimer

GoldenRoute is an academic simulation with fictional hospitals, cases, availability and travel estimates. It does not provide medical advice, triage, admission decisions or dispatch authorization. Crew and hospital operators retain authority in the demonstration.

Do not enter real patient information or use the prototype for real emergency response.

## Attribution and licensing

This repository uses the Studio Admin UI foundation. The original template is MIT licensed and attributed to Mohammed Arham Khan in `LICENSE`. GoldenRoute-specific code and documentation are additions to that foundation.

The MIT license and copyright notice in `LICENSE` must be preserved in copies or substantial portions of the software.
