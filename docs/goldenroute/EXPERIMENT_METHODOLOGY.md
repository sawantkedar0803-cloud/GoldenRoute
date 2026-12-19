# How the experiment works

## Question

If every strategy sees the same fictional reports, how often does its chosen hospital meet the recorded requirements, and how soon could all required resources be ready under the model? A separate exercise asks how well the choice holds up if the reports are wrong.

## Four separate exercises

1. The ten curated examples check known behaviours. They are excluded from the statistical sample.
2. The main benchmark creates a fresh Mumbai fixture for each independent decision. No prior benchmark case changes the next one.
3. Uncertainty analysis reuses the same cases and freezes choices before perturbing inputs. These are repeated observations of the original cases.
4. A local reservation exercise deliberately shares a resource across multiple pending requests. This is separate from the independent benchmark.

## Sampling plan GR6.1

The default seed is 20261219. Mulberry32 uses the low 32 bits of the seed plus the zero-based case index times 0x9e3779b1. The input is reproducible from version, seed, profile and index. The balanced profile cycles in the following order. Each condition gets 62 or 63 of 500 cases. Other profiles hold one condition fixed. No case is discarded because of the result.

| Condition | Change from base assumptions |
| --- | --- |
| Normal | Base settings |
| Peak | Peak traffic |
| Delays | Uniform integer preparation from 3 through 45 minutes |
| Scarcity | Each requested quantity has a 75% zero-availability draw |
| Stale | Each report has a 65% stale draw |
| Specialists | Always request one specialist, with 65% unavailability at each site |
| Monsoon | Monsoon traffic and one uniformly chosen corridor closure |
| Mixed | Combine the changes, using monsoon traffic instead of peak |

Each case uses 20 existing fictional sites at the same reference time. Pick one site uniformly and offset latitude and longitude independently by up to 0.008 degrees. These pickups cluster near hospitals and are not population-weighted or road-snapped. Sample one category independently of requirements. The six equally likely profiles request one ICU bed, one emergency bed, one ICU bed plus a ventilator, one theatre, one trauma bay or one emergency bed plus a ventilator. No diagnosis determines equipment.

Base preparation is a uniform integer from 3 to 16 minutes. Stale probability is 10% with ages 16–40 minutes, otherwise reports are verified and aged 0–5 minutes. Suspension probability is 5%. Fixture department closures remain. Requested quantities have a 15% zero draw, otherwise 1–3 units capped at installed capacity. Other quantities retain fixture values. A specialist is requested with 20% probability, sampled uniformly across roles. At each hospital the role is unavailable with 20% probability, otherwise available or on call with equal probability. On-call delay is 5–40 minutes. A background ICU request is attempted in 40% of cases at one random site. Only a valid confirmation changes capacity. These are chosen demonstration assumptions, not estimates of local prevalence.

## Decision rules

One call to recommend validates and evaluates the shared snapshot. All four selections come from its own baseline references. No external routing is requested. Straight-line distance uses Haversine. Local travel uses a 1.35 road factor, 32 km/h, the existing traffic multipliers and whole-minute ceiling. Closed corridors are blocked.

- Geographical picks the shortest straight-line distance without checking suitability or route.
- Shortest travel picks minimum reachable travel without checking suitability.
- Nearest eligible picks minimum travel among verified or fresh, eligible and reachable sites.
- GoldenRoute minimises the maximum of travel, remaining preparation and specialist mobilisation among eligible reachable sites. The main benchmark assumes immediate parallel preparation. The displayed maximum is a model estimate.

Simple ties preserve hospital ID order. GoldenRoute ties prefer verified reports, shorter travel, shorter preparation and finally hospital ID.

## Counting and time formulas

Use all supplied cases for rates unless explicitly showing selected destinations. A confirmed mandatory shortage excludes intake and department closure. A verification warning records uncertainty. Missing travel records a blocked route when a site was selected. No destination is an abstention. Flags can overlap. The outcome chart uses the first applicable category in order of abstention, mismatch, closed or suspended, verification, blocked and eligible. Divide each count by the sample size to obtain its percentage.

Travel summaries include every finite travel estimate, even if the site fails eligibility. Readiness uses eligible reachable choices only. Missing values remain unavailable. Quantiles interpolate linearly at index (n − 1) times the requested probability in sorted order. No transfer time or penalty is imputed.

Each baseline has its own paired subset where both methods have valid readiness. Difference in minutes is baseline minus GoldenRoute. Positive, zero and negative respectively mean earlier, equal and later GoldenRoute readiness. Relative advantage is 100 times the sum of differences divided by the sum of paired baseline times. A zero denominator or empty sample yields N/A. Trade-offs require strictly longer travel and strictly earlier readiness. Extra travel and readiness gain are means on that subset.

Timing uses performance.now around recommend only after ten warmups. This includes engine validation, evaluation, local routing and ranking. The timer excludes case generation, uncertainty, rendering and external services. Runtime and UTC completion time are excluded from deterministic comparisons.

## Realised conditions

The separate generator uses the case seed XOR 0x53affbad. Draw independent uniform values per hospital in ID order for travel, preparation and loss. Reuse draws across levels and strategies. Multiply the reported durations by one plus signed uniform error. Travel varies by up to 10%, 20% or 30%, preparation by up to 20%, and combined varies each by up to 20%. The accurate control uses zero error. The production readiness helper retains fractional travel and rounds remaining preparation up to whole minutes. That ceiling can raise mean preparation even under symmetric error. Mobilisation stays fixed.

The resource-loss trial independently disables each originally eligible reachable site with probability 10% and leaves times unchanged. This models loss of a required resource without modelling which item failed. Record failed initial choices separately over initially eligible choices. Exclude failed pairs from time comparisons. Realised tables compare nearest eligible and GoldenRoute only on jointly surviving pairs. Per-case JSON retains all four. Suboptimal counts and regret use every surviving GoldenRoute choice. Regret equals its realised time minus the best surviving time in hindsight. The retrospective optimum never feeds the decision.

## Local reservation conflict simulation

At the isolated Carewell fixture, create all one-ICU requests first. Confirm in original and reverse order using the hospital store. Repeat successful confirmations and check confirmed IDs and allocations against supply before any free-capacity clamping. Release the first hold. With a single bed, retry the next pending request. Complete one handover and restore its occupancy. Other holds remain in place. These are sequential local operations and cannot establish distributed transaction safety.

## Interpretation

The engine explicitly optimises estimated readiness. It should never lose on that objective with accurate shared estimates. Eligibility filtering likewise explains zero confirmed mismatches among selected eligible sites. The meaningful questions are how frequently choices differ, what extra travel they incur, when no destination qualifies and how often error reverses the ranking. One seed and assumed distributions do not establish clinical benefit, survival, AI accuracy, guaranteed treatment times or real Mumbai performance.
