# Simulation Lab and Performance Analytics

This academic prototype uses synthetic fixtures. Read [the measured results](BENCHMARK_RESULTS.md) alongside [the sampling plan and formulas](EXPERIMENT_METHODOLOGY.md).

## One-minute demonstration

- **0–10 seconds** Open /dashboard/simulation. Run Parallel preparation and show calculations. Unity has a seven-minute drive and needs 25 minutes to prepare. Horizon takes 12 minutes to reach and eight minutes to prepare. The model predicts a 13-minute readiness difference.
- **10–20 seconds** Select Benchmark Experiment and Run Benchmark. Keep Balanced, 500 and 20261219. The ten curated examples are separate. This leaves any active crew records intact.
- **20–35 seconds** Select View Results. Compare 178 confirmed mismatches for geographical selection with the 52 abstentions for each filtered method. Explain the denominator of 448 eligible pairs.
- **35–45 seconds** Select Readiness. Show the 347 ties and the trade-off. In 97 pairs the algorithm chose a longer trip for earlier estimated readiness. The mean extra journey in those cases was 8.94 minutes.
- **45–55 seconds** Select Uncertainty. Show the ten losses under combined errors. In Cases, search B0019. Its initial nearest eligible readiness was 35 minutes versus 31 for GoldenRoute. Under travel error a shorter trip can win. Inspect individual realisations to see when the ranking changes.
- **55–60 seconds** Open Reservations and show the 20 requests for five beds. Export the summary CSV for the presentation.

## Reproduction

Run these commands from the repository root with the installed npm dependencies.

```powershell
npm.cmd run benchmark:goldenroute
npm.cmd run benchmark:goldenroute -- 250 42
npm.cmd run test:goldenroute
npx.cmd tsc --noEmit
npm.cmd run build
```

The first command regenerates BENCHMARK_RESULTS.md and results/ in docs/goldenroute. The second writes a separate results/250-42/ directory. Supported counts are 100, 250, 500 and 1000. Seeds are integers from zero through 4294967295. The CLI uses the balanced profile. Browser controls also allow a single condition. Compare rows and operational summaries when checking reproducibility. Runtime and completion timestamps vary.

## Architecture and files

- src/lib/goldenroute/benchmark/generator.ts builds a new independent fixture for every index. evaluator.ts uses the production engine once per measured case, then perturbs reported times for fixed choices. metrics.ts aggregates and orchestrates runs. stress.ts exercises an isolated hospital store. exports.ts is shared by the browser and src/scripts/benchmark.ts.
- The two route-local screens use dashboard/_components/experiment.tsx for shared displays and the last complete in-memory result. Browser work yields after each ten cases. Cancellation, invalid inputs and unmounts do not publish partial results. The completed result survives client navigation. Reloading clears it. Export before reloading.
- The existing runScenario helper can return a validated session for explicit playback. Open in dashboard requires a second action confirming replacement of the local coordination session and draft. Isolated benchmark and stress runs never publish to the operational store.
- The default archived outputs are [cases](results/cases.csv), [strategy summaries](results/summary.csv), [paired results](results/paired.csv), [conditions](results/conditions.csv), [sensitivity](results/sensitivity.csv), [stress](results/stress.csv) and [full JSON](results/experiment.json). CSV times are minutes. Blank numeric fields have no valid observation. JSON includes execution timing in milliseconds, config, rows, strategy choices and trials. Methods follow geographical, shortest travel, nearest eligible and GoldenRoute order. Trials follow the sensitivity table order. Reconstruct detailed hospital inputs with generate(config, row.index) using the same code version.
- Screenshots are in screenshots/simulation-*.png, screenshots/benchmark-controls.png and screenshots/analytics-*.png.

## What to say to judges

Describe this as a reproducible comparison under explicit synthetic assumptions. Lead with the paired denominator, ties, loss cases and missing destinations. The largest estimated gains occur in the preparation-delay stratum. Mixed conditions produced just 19 pairs out of 62 cases and no estimated gain. A model that minimises readiness is expected to perform well on its own objective. These data cannot support claims about clinical outcomes, real response times, survival, AI accuracy or safe concurrent deployment.

## Phase 7 checklist

- Recheck the complete workflow on target browsers, verify the demo machine and preserve a copy of exported results and screenshots.
- Review vercel.json before hosting. Its ignoreCommand exits successfully to skip builds. Its permanent wildcard redirect sends requests on other hosts to studio-admin.arhamkhnz.com. The inherited deployment command targets Cloudflare. Select a hosting target and validate production routing before any release.
- Verify icons, external map availability, offline behaviour, session reset and privacy messaging. No real patient information should be used.
- Multi-device coordination would require authentication, transactional server allocations, a trusted clock, concurrency testing and durable logs. No such capability is established by the local stress exercise.
