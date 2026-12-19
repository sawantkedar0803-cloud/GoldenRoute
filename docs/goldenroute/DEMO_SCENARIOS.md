# Reproducible demonstrations

Run `npm.cmd run test:goldenroute` from C:\GoldenRoute. Each numbered test executes the matching `runScenario(number)` from `src/data/goldenroute/scenarios.ts`. Each call starts a fresh local store and returns emergency, before, after, confirmations and history. The suite prints detailed examples for 1 and 4. All records are fictional.

| ID and demonstration | Input and simulated conditions | Expected observation |
|---|---|---|
| 1 Nearest failure | Kurla, one ICU, H001 has zero | Nearest fails. H007 leads with 10 minutes and H002 follows with 11. |
| 2 Parallel preparation | One ICU, two-site fixture, H004 travel 7 and prep 25, H002 travel 12 and prep 8 | H002 wins by 13 readiness minutes. |
| 3 Stale data | Dadar, one ICU, H003 report 35 minutes old | H003 requires verification. A verified alternative leads. |
| 4 Last bed | Andheri, A01 and A02 each request one ICU at H005 before either confirmation | First accepted, second blocked. H014 becomes the second crew's primary. |
| 5 Monsoon | Kurla, one emergency bed, Kurla corridor closed | H001 becomes unreachable. A feasible destination replaces it. |
| 6 Peak traffic | Kurla, one ICU, peak traffic with severe Sion-Panvel congestion | Ranking changes from normal traffic. |
| 7 Decline | Kurla, one ICU, primary rejects pre-alert | History retains the rejection. First backup moves up. |
| 8 No match | Kurla, nine ICU beds requested as a capacity stress test | No primary or backups. Continue manual coordination. |
| 9 Network interruption | Kurla, one ICU, offline mode | Cached reports show timestamps. No current option is asserted. |
| 10 Pre-alert | Andheri, one ICU at H005 accepted before E002 is created | New request sees zero free at H005 and receives alternatives. |
