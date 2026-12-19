# How matching works

All thresholds, speeds, availability and times are illustrative. The engine predicts earliest resource readiness under simulation assumptions. It makes no clinical decisions, acceptance guarantees or outcome predictions.

```text
validate explicit crew-confirmed requirements and snapshot
expire old requests and holds
for each unique hospital
  compute free quantities after other holds and completed handovers
  collect every mandatory shortage, unknown, rejection and report warning
  estimate travel for baseline comparisons, including unsuitable sites
  if eligible and reachable
    ready = max(travel, remaining preparation, remaining specialist mobilisation)
sort eligible reachable sites by readiness, verification, travel, remaining prep, ID
return primary, up to two backups, remaining options and separate exception groups
```

## Eligibility and time

Only crew-selected requirements apply. Categories never infer resources or priority. Blood is an exact group check. Facilities need both installed capability and operational status. An on-call specialist needs confirmation and a known mobilisation time.

Age up to five minutes can qualify with a connected simulated API report or explicit current verification at or after the latest update. Older reports through 15 minutes require verification. Beyond 15 minutes they are stale. Missing, invalid or future report times cannot qualify. Offline mode retains cached timestamps and prevents ranking. A stale zero is historical. A confirmed zero, rejection or absent permanent capability excludes. Any unresolved requirement prevents ranking. Reports, verification, case acceptance and active holds have separate fields.

The local provider multiplies Haversine kilometres by 1.35, divides by 32 km/h, converts to minutes, applies a traffic multiplier and rounds up. Normal, moderate, peak, severe and monsoon factors are 1, 1.3, 1.8, 2.6 and 2.1. Corridor settings override global traffic. These are destination-based corridor fixtures. A closure blocks the estimate unless a provider supplies a separate alternate route.

Before acknowledgement, elapsed work is zero. A stated start delay applies to parallel preparation and required mobilisation. After acceptance, subtract elapsed time since acknowledgement, round remaining minutes up and floor at zero. Travel 7 and preparation 25 gives 25. Travel 12 and preparation 8 gives 12, a 13-minute advantage. If preparation takes 25 with a 3-minute delay and 5 minutes have elapsed after acceptance, 23 remain.

## Comparisons and allocation

Nearest uses straight-line distance regardless of suitability. Fastest uses the lowest available travel estimate regardless of resources. Fastest eligible also enforces resource checks. GoldenRoute optimises parallel readiness. Only ranked candidates have comparable readiness differences. An unsuitable baseline reports its reason with no invented transfer time.

Report gross available counts before local holds. Pending pre-alerts consume nothing. A synchronous confirmation checks eligibility again and starts a configurable 15-minute hold. The same case can use its own hold. Other cases see reduced capacity. Cancellation, release and expiry remove deductions without incrementing reported quantities. Completed handovers keep consuming capacity until the demo resets. For example, two requests against one free ICU leave one pending conflict after the first acceptance. Effective capacity stays zero. Only numeric resources are reserved. Specialist and blood checks are categorical.

This policy requires hospital oversight. There is no automatic clock, cross-device lock, discharge reconciliation or real-time feed. Production needs atomic server-side checks, authenticated updates and independent validation.
