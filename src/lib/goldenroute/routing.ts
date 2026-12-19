import { policy } from "./constants";
import { type Hospital, type Point, point, type SimulationSettings } from "./model";
export function haversine(a: Point, b: Point) {
  point.parse(a);
  point.parse(b);
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export type RoutingProvider = (
  pickup: Point,
  h: Hospital,
  settings: SimulationSettings,
) => {
  routingSource: "OSRM" | "DEMO_ESTIMATE" | "CACHED_ROUTE" | "UNAVAILABLE";
  estimatedRoadDistanceKm: number | null;
  estimatedTravelMinutes: number | null;
  alternative?: boolean;
  disruptionWarnings?: string[];
};
export const localRoute: RoutingProvider = (pickup, h, s) => {
  const estimatedRoadDistanceKm = haversine(pickup, h.coordinates) * policy.roadFactor;
  const factor = policy.traffic[s.conditions[h.corridor] ?? s.traffic];
  const demo = s.comparison;
  const fixed =
    demo && demo.pickup.latitude === pickup.latitude && demo.pickup.longitude === pickup.longitude
      ? demo.minutes[h.id]
      : undefined;
  return {
    routingSource: "DEMO_ESTIMATE",
    estimatedRoadDistanceKm,
    estimatedTravelMinutes:
      fixed === undefined
        ? Math.ceil((60 * estimatedRoadDistanceKm * factor) / policy.speed)
        : Math.ceil(fixed * factor),
  };
};
export function travel(pickup: Point, h: Hospital, s: SimulationSettings, provider: RoutingProvider) {
  const route = provider(pickup, h, s);
  const trafficCondition = s.conditions[h.corridor] ?? s.traffic;
  const closed = s.closed.includes(h.corridor);
  const disruptionWarnings = [...(route.disruptionWarnings ?? [])];
  if (closed) disruptionWarnings.push(`${h.corridor} closed.${route.alternative ? " Using alternate route." : ""}`);
  if (trafficCondition !== "normal") disruptionWarnings.push(`Simulated ${trafficCondition} traffic.`);
  if (route.routingSource === "CACHED_ROUTE") disruptionWarnings.push("Cached estimate only.");
  const minutes = route.estimatedTravelMinutes;
  const distance = route.estimatedRoadDistanceKm;
  const blocked =
    (closed && !route.alternative) ||
    route.routingSource === "UNAVAILABLE" ||
    minutes === null ||
    !Number.isFinite(minutes) ||
    minutes < 0 ||
    distance === null ||
    !Number.isFinite(distance) ||
    distance < 0;
  if (blocked) disruptionWarnings.push("No reliable route available.");
  return {
    straightLineDistanceKm: haversine(pickup, h.coordinates),
    corridor: h.corridor,
    trafficCondition,
    disruptionWarnings,
    routingSource: blocked ? ("UNAVAILABLE" as const) : route.routingSource,
    estimatedRoadDistanceKm: blocked ? null : distance,
    estimatedTravelMinutes: blocked ? null : minutes,
  };
}
