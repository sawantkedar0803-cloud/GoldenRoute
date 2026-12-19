import { z } from "zod";

import { type Point, point as shape } from "./model";

const response = z.object({
  code: z.literal("Ok"),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          type: z.literal("LineString"),
          coordinates: z.array(z.tuple([shape.shape.longitude, shape.shape.latitude])).min(2),
        }),
      }),
    )
    .min(1),
});
export function parseRoad(data: unknown) {
  const r = response.parse(data).routes[0];
  return {
    km: r.distance / 1000,
    minutes: Math.ceil(r.duration / 60),
    line: r.geometry.coordinates.map(([lng, lat]): [number, number] => [lat, lng]),
  };
}
export type Road = ReturnType<typeof parseRoad>;
const cache = new Map<string, Road>();
let next = 0;
export async function fetchRoad(a: Point, b: Point, signal: AbortSignal, request: typeof fetch = fetch) {
  const key = [a, b].map((p) => [p.longitude, p.latitude].join(",")).join(";");
  const cached = cache.get(key);
  if (signal.aborted) return;
  if (cached) return { ...cached, cached: true };
  try {
    const start = Math.max(Date.now(), next);
    next = start + 1100;
    await new Promise((resolve) => setTimeout(resolve, start - Date.now()));
    if (signal.aborted) return;
    const result = await request(
      `https://router.project-osrm.org/route/v1/driving/${key}?overview=full&geometries=geojson`,
      { signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]) },
    );
    if (!result.ok) return;
    const road = parseRoad(await result.json());
    if (signal.aborted) return;
    if (cache.size >= 40) cache.clear();
    cache.set(key, road);
    return { ...road, cached: false };
  } catch {
    return undefined;
  }
}
