import { eligibility } from "./eligibility";
import { type EmergencyRequest, type Hospital, inputSchema, type RecommendationInput, type Snapshot } from "./model";
import { readiness } from "./readiness";
import { expire } from "./reservation";
import { localRoute, type RoutingProvider, travel } from "./routing";

function evaluate(h: Hospital, e: EmergencyRequest, s: Snapshot, provider: RoutingProvider) {
  const match = eligibility(h, e, s);
  const route = travel(e.pickup, h, s.settings, provider);
  const timing =
    match.requiredResourceMatch && route.estimatedTravelMinutes !== null
      ? readiness(
          route.estimatedTravelMinutes,
          h.preparation,
          match.mobilisation,
          s.settings.now,
          match.alert ?? undefined,
        )
      : null;
  const exclusionExplanation = [
    ...match.reasons.map((r) => r.message),
    ...(route.estimatedTravelMinutes === null ? route.disruptionWarnings : []),
  ].join(" ");
  return {
    hospitalId: h.id,
    name: h.name,
    locality: h.locality,
    coordinates: h.coordinates,
    ...match,
    ...route,
    hospitalPreparationMinutes: h.preparation,
    timing,
    estimatedReadyMinutes: timing?.estimatedReadyMinutes ?? null,
    rank: null as number | null,
    differenceMinutes: null as number | null,
    selectionExplanation: "",
    exclusionExplanation,
  };
}
export type Candidate = ReturnType<typeof evaluate>;
function compare(a: Candidate, b: Candidate) {
  return (
    (a.estimatedReadyMinutes ?? Infinity) - (b.estimatedReadyMinutes ?? Infinity) ||
    Number(b.freshness.status === "VERIFIED") - Number(a.freshness.status === "VERIFIED") ||
    (a.estimatedTravelMinutes ?? Infinity) - (b.estimatedTravelMinutes ?? Infinity) ||
    (a.timing?.preparationMinutes ?? Infinity) - (b.timing?.preparationMinutes ?? Infinity) ||
    a.hospitalId.localeCompare(b.hospitalId, "en")
  );
}
function explain(c: Candidate) {
  const t = c.timing;
  if (!t) return "";
  return (
    `${c.name} ranks #${c.rank}. All requirements match (${c.freshness.status}). Travel ${c.estimatedTravelMinutes} min, preparation remaining ${t.preparationMinutes} min, specialist remaining ${t.specialistMinutes} min. Earliest resource readiness ${t.estimatedReadyMinutes} min (${t.assumption}).` +
    (c.rank === 1 ? "" : ` ${c.differenceMinutes} min behind primary.`)
  );
}
export function recommend(input: RecommendationInput, provider: RoutingProvider = localRoute) {
  const { snapshot, emergency: e } = inputSchema.parse(input);
  const s = expire(snapshot);
  const all = s.hospitals
    .map((h) => evaluate(h, e, s, provider))
    .sort((a, b) => a.hospitalId.localeCompare(b.hospitalId));
  const ranked = all.filter((c) => c.timing !== null).sort(compare);
  const primary = ranked.at(0) ?? null;
  ranked.forEach((c, i) => {
    c.rank = i + 1;
    c.differenceMinutes = (c.estimatedReadyMinutes ?? 0) - (primary?.estimatedReadyMinutes ?? 0);
    c.selectionExplanation = explain(c);
  });
  const nearest = [...all].sort((a, b) => a.straightLineDistanceKm - b.straightLineDistanceKm);
  const fastest = all
    .filter((c) => c.estimatedTravelMinutes !== null)
    .sort((a, b) => (a.estimatedTravelMinutes ?? 0) - (b.estimatedTravelMinutes ?? 0));
  function baseline(c?: Candidate) {
    return c
      ? {
          hospitalId: c.hospitalId,
          suitable: c.rank !== null,
          reason: c.exclusionExplanation,
          differenceMinutes: c.differenceMinutes,
        }
      : null;
  }
  return {
    simulated: true,
    evaluated: all.length,
    emergencyId: e.id,
    asOf: s.settings.now,
    status: primary ? ("OPTIONS_AVAILABLE" as const) : ("NO_ELIGIBLE_HOSPITAL" as const),
    guidance: primary
      ? "Crew selects destination. Availability does not guarantee admission."
      : "No suitable destination verified. Continue dispatcher coordination and manual verification.",
    primary,
    backups: ranked.slice(1, 3),
    remaining: ranked.slice(3),
    verification: all.filter((c) => c.status === "VERIFICATION_REQUIRED"),
    ineligible: all.filter((c) => c.status === "INELIGIBLE"),
    unreachable: all.filter((c) => c.status === "ELIGIBLE" && !c.timing),
    baselines: {
      nearest: baseline(nearest[0]),
      fastest: baseline(fastest[0]),
      fastestEligible: baseline(fastest.find((c) => c.rank !== null)),
      goldenRoute: baseline(primary ?? undefined),
    },
  };
}
export type Recommendation = ReturnType<typeof recommend>;
export function ranked(r: Recommendation) {
  return r.primary ? [r.primary, ...r.backups, ...r.remaining] : [];
}
export function candidates(r: Recommendation) {
  return [...ranked(r), ...r.verification, ...r.ineligible, ...r.unreachable];
}
