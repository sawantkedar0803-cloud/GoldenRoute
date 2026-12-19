# GoldenRoute AI handoff

GoldenRoute is an academic emergency facility recommendation prototype for fictional Mumbai hospital readiness and simulated pre-alerts. It must never be used for real dispatch or clinical decisions.

## Current verified progress

- Phase 0 setup and Phase 1 dashboard shell are complete.
- Phase 2 provides the standalone engine, fixtures, tests, API handlers and vanilla Zustand store.
- Phase 3 connects the Ambulance Console.
- Phase 4 connects hospital intake, reservations, preparation, handover and occupancy restoration.
- Phase 5 connects the Emergency Control Room, shared clock, alerts and replay.
- Phase 6 adds Simulation Lab and Performance Analytics.
- Phase 7A.1 completed with a conditional pass.
- Phase 7A.2 submission polish is complete; browser QA remains for Phase 7A.3.

Phase 7A.1 verified:

- 173/173 GoldenRoute regression tests passed.
- TypeScript type checking passed.
- Production build passed.
- All 18 tested HTTP routes returned expected responses.
- No source modifications were made during that phase.
- Existing benchmark evidence was preserved.

Phase 7A.2 has:

- Rewritten the README for GoldenRoute judges, evaluators and developers.
- Rewritten the contribution guide with current setup and validation instructions.
- Corrected the automated-test instruction in `AGENTS.md`.
- Added an optional `SITE_URL` environment convention.
- Removed the unverified author and inherited repository URL from application metadata.
- Added a narrow Biome exclusion for the untracked `.agents` skill bundle.
- Fixed the isolated `dashboard-paths.ts` template diagnostic.

Final Phase 7A.2 verification:

- 173/173 GoldenRoute regression tests passed.
- Local TypeScript compiler passed with `--noEmit`.
- Production build passed without warnings.
- `npm run lint` exited 0 with 4 existing warnings and 1 deferred-file info.
- `npm run check` exited 0 with 300 formatting/line-ending errors, 4 warnings and 1 info.
- All 18 previously tested HTTP routes returned expected responses.

## Architecture

The root redirects to `/dashboard/default`. GoldenRoute dashboard routes are:

- `/dashboard/default`
- `/dashboard/ambulance`
- `/dashboard/hospital`
- `/dashboard/control-room`
- `/dashboard/simulation`
- `/dashboard/performance`

The shared dashboard layout mounts one `GoldenRouteProvider`. Route-local client components use `useGoldenRoute` and `useGoldenRouteStore`.

The engine is under `src/lib/goldenroute`. Fixtures and scenarios are under `src/data/goldenroute`. Tests are under `src/tests/goldenroute`.

## Evidence and limitations

The authoritative benchmark sources are:

- `BENCHMARK_RESULTS.md`
- `EXPERIMENT_METHODOLOGY.md`
- `docs/goldenroute/results`

Do not regenerate or modify benchmark evidence without explicit approval.

All case data and ranking ETAs are simulated. OpenStreetMap tiles and optional OSRM road geometry require internet. A loaded application can perform local matching without map connectivity, but a cold start is not fully offline.

No live or shared backend exists. Session persistence is tab-local. Multi-device allocation requires authenticated server-side transactions and concurrency controls.

## Phase 7A status

Phase 7A is not complete until browser QA is performed.

Remaining Phase 7A.3 browser QA:

- Desktop and mobile layouts
- Light and dark themes
- Full ambulance, hospital and control-room workflow
- Online and blocked map services
- Browser offline and simulated offline behavior
- Session persistence and reset
- Search, sidebar and theme controls

Deployment prerequisites:

- Set `SITE_URL` to the final canonical HTTPS origin, or rely on Vercel production URL variables.
- Confirm the production domain before deployment.
- Verify robots, sitemap and social image URLs on the target host.
- Obtain explicit deployment approval.

Deferred:

- `src/lib/goldenroute/benchmark/archive.ts`
- `src/app/(main)/dashboard/performance/_components/previous.tsx`

These files are preserved but not integrated or advertised as implemented benchmark history.
