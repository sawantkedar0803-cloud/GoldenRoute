# GoldenRoute synthetic benchmark

500 independent cases · Seed 20261219 · Balanced · GR6.1 · 2026-12-19T12:04:51.761Z

Each case uses one offline recommendation over 20 fictional sites. The alternatives select by straight-line distance, shortest reachable travel or shortest eligible travel. GoldenRoute minimises parallel readiness. See [experiment methodology](EXPERIMENT_METHODOLOGY.md).

## Three presentation findings

- The geographical choice missed a confirmed requirement in 178 of 500 cases. GoldenRoute abstained in 52 cases.

- Against nearest eligible, mean estimated readiness was earlier by 2.45 minutes across 448 pairs. There were 347 ties.

- With combined travel and preparation uncertainty, GoldenRoute was later in 10 of 448 pairs.

## Selection counts and estimated minutes

| method | total | eligible | mismatch | closed | verify | blocked | abstain | onlyVerify | onlyBlocked | travelN | travel | medianTravel | ready | median | p90 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Geographical | 500 | 194 | 178 | 25 | 97 | 13 | 0 | 97 | 6 | 487 | 2.81 | 3 | 14.80 | 12 | 33 |
| Shortest travel | 500 | 198 | 179 | 25 | 98 | 0 | 0 | 98 | 0 | 500 | 3.32 | 3 | 14.92 | 12 | 33 |
| Nearest eligible | 500 | 448 | 0 | 0 | 0 | 0 | 52 | 0 | 0 | 448 | 12.37 | 8 | 19.49 | 15 | 36 |
| GoldenRoute | 500 | 448 | 0 | 0 | 0 | 0 | 52 | 0 | 0 | 448 | 14.31 | 11 | 17.04 | 13 | 31 |

Travel uses travelN observations. Readiness uses eligible observations. Verify and blocked are independent flags. OnlyVerify and onlyBlocked are exclusive chart counts.

## Paired comparisons with GoldenRoute

| method | n | baseline | golden | wins | ties | losses | difference | median | percent | trades | extra | gain |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Geographical | 194 | 14.80 | 11.23 | 66 | 128 | 0 | 3.57 | 0 | 24.10 | 64 | 10.86 | 10.39 |
| Shortest travel | 198 | 14.92 | 11.41 | 67 | 131 | 0 | 3.52 | 0 | 23.55 | 64 | 10.86 | 10.39 |
| Nearest eligible | 448 | 19.49 | 17.04 | 101 | 347 | 0 | 2.45 | 0 | 12.56 | 97 | 8.94 | 10.94 |

Positive differences favour GoldenRoute. Extra and gain are minutes among longer trips with earlier readiness.

## Distribution and nearest eligible comparison

| condition | total | method | n | baseline | golden | wins | ties | losses | difference | median | percent | trades | extra | gain |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Normal | 63 | Nearest eligible | 63 | 11.22 | 9.92 | 20 | 43 | 0 | 1.30 | 0 | 11.60 | 19 | 6.53 | 4.11 |
| Peak | 63 | Nearest eligible | 63 | 14.76 | 14.25 | 6 | 57 | 0 | 0.51 | 0 | 3.44 | 5 | 16.80 | 5 |
| Delays | 63 | Nearest eligible | 63 | 26.59 | 15.10 | 47 | 16 | 0 | 11.49 | 10 | 43.22 | 45 | 9.84 | 15.53 |
| Scarcity | 63 | Nearest eligible | 54 | 19.76 | 18.98 | 3 | 51 | 0 | 0.78 | 0 | 3.94 | 3 | 5.33 | 14 |
| Stale | 62 | Nearest eligible | 62 | 16.68 | 16.15 | 6 | 56 | 0 | 0.53 | 0 | 3.19 | 6 | 9.33 | 5.50 |
| Specialists | 62 | Nearest eligible | 62 | 22.48 | 19.90 | 15 | 47 | 0 | 2.58 | 0 | 11.48 | 15 | 7.20 | 10.67 |
| Monsoon | 62 | Nearest eligible | 62 | 15.47 | 15.08 | 4 | 58 | 0 | 0.39 | 0 | 2.50 | 4 | 9 | 6 |
| Mixed | 62 | Nearest eligible | 19 | 50.89 | 50.89 | 0 | 19 | 0 | 0 | 0 | 0 | 0 | N/A | N/A |

## Realised sensitivity versus nearest eligible

| level | n | baseline | golden | wins | ties | losses | difference | median | percent | medianBase | medianGolden | baseLoss | resourceLoss | suboptimal | regret |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Accurate | 448 | 19.49 | 17.04 | 101 | 347 | 0 | 2.45 | 0 | 12.56 | 15 | 13 | 0 | 0 | 0 | 0 |
| Travel 10% | 448 | 19.51 | 17.04 | 102 | 344 | 2 | 2.47 | 0 | 12.66 | 15 | 13 | 0 | 0 | 17 | 0.04 |
| Travel 20% | 448 | 19.53 | 17.04 | 98 | 344 | 6 | 2.49 | 0 | 12.73 | 15 | 13 | 0 | 0 | 32 | 0.15 |
| Travel 30% | 448 | 19.57 | 17.07 | 96 | 344 | 8 | 2.50 | 0 | 12.76 | 15 | 13 | 0 | 0 | 44 | 0.33 |
| Prep 20% | 448 | 19.93 | 17.33 | 94 | 350 | 4 | 2.60 | 0 | 13.07 | 16 | 14 | 0 | 0 | 12 | 0.04 |
| Combined | 448 | 19.99 | 17.35 | 94 | 344 | 10 | 2.64 | 0 | 13.19 | 16 | 14 | 0 | 0 | 45 | 0.20 |
| Resource loss | 403 | 19.54 | 17.20 | 87 | 316 | 0 | 2.34 | 0 | 11.99 | 15 | 13 | 36 | 40 | 0 | 0 |

Resource losses count previously eligible destinations that failed. Suboptimal and regret use surviving GoldenRoute decisions.

## Local reservation conflict simulation

| order | requests | beds | success | blocked | final | negative | duplicates | released | occupied | occupiedFree | restored |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FIFO | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 1 |
| Reverse | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 1 |
| FIFO | 5 | 2 | 2 | 3 | 0 | 0 | 0 | 1 | 1 | 1 | 2 |
| Reverse | 5 | 2 | 2 | 3 | 0 | 0 | 0 | 1 | 1 | 1 | 2 |
| FIFO | 10 | 3 | 3 | 7 | 0 | 0 | 0 | 1 | 1 | 1 | 2 |
| Reverse | 10 | 3 | 3 | 7 | 0 | 0 | 0 | 1 | 1 | 1 | 2 |
| FIFO | 20 | 5 | 5 | 15 | 0 | 0 | 0 | 1 | 1 | 1 | 2 |
| Reverse | 20 | 5 | 5 | 15 | 0 | 0 | 0 | 1 | 1 | 1 | 2 |

## Local engine time in milliseconds

| total | mean | median | p95 |
| --- | --- | --- | --- |
| 414.20 | 0.83 | 0.68 | 1.41 |

## Limits

These results describe synthetic decisions. Minimising readiness and filtering eligibility make estimated wins and low mismatch expected by design. There is no measured clinical benefit, real Mumbai validation, transfer penalty or distributed concurrency guarantee. Runtime varies by machine.
