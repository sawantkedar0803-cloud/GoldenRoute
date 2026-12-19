import { createSnapshot, sampleEmergency } from "../../../data/goldenroute/fixtures";
import { createGoldenRouteStore } from "../../../stores/goldenroute/goldenroute-store";
import { effectiveCapacity } from "../eligibility";
export function stress(requests: number, beds: number, reverse = false) {
  const store = createGoldenRouteStore();
  const a = store.getState();
  const seed = createSnapshot();
  const site = seed.hospitals[4];
  seed.hospitals = [site];
  site.capacity.icu.available = beds;
  a.resetSimulation(seed);
  const snapshot = () => store.getState().snapshot;
  const free = () => effectiveCapacity(site, snapshot()).icu;
  const ids = Array.from({ length: requests }, (_, i) => {
    const e = { ...sampleEmergency(site), id: `S${i}`, ambulanceId: `U${i}` };
    a.createEmergency(e);
    const id = a.sendPreAlert(e.id, site.id);
    if (!id) throw Error("Missing stress request");
    return id;
  });
  if (reverse) ids.reverse();
  let negative = 0;
  let duplicates = 0;
  const accepted = ids.filter((id) => {
    const ok = a.acceptEmergency(id).ok;
    if (ok) a.acceptEmergency(id);
    const holds = snapshot().reservations.filter((x) => x.state === "confirmed");
    if (holds.length > beds) negative++;
    if (new Set(holds.map((h) => h.emergencyId)).size !== holds.length) duplicates++;
    return ok;
  });
  const success = accepted.length;
  const final = free();
  a.releaseReservation(accepted[0]);
  const released = free();
  const next = success > 1 ? accepted[1] : ids[1];
  if (success === 1) a.acceptEmergency(next);
  a.markArrived(next);
  a.releaseReservation(next, "completed");
  const occupied = snapshot().reservations.filter((r) => r.state === "completed").length;
  const occupiedFree = free();
  a.restoreOccupancy(next);
  const restored = free();
  if (
    success !== beds ||
    negative ||
    duplicates ||
    final !== 0 ||
    released !== 1 ||
    occupied !== 1 ||
    restored !== (occupiedFree ?? 0) + 1
  )
    throw Error("Capacity invariant failed");
  return {
    order: reverse ? "Reverse" : "FIFO",
    requests,
    beds,
    success,
    blocked: requests - success,
    final,
    negative,
    duplicates,
    released,
    occupied,
    occupiedFree,
    restored,
  };
}
export function stressSuite() {
  return [
    [2, 1],
    [5, 2],
    [10, 3],
    [20, 5],
  ].flatMap(([n, b]) => [stress(n, b), stress(n, b, true)]);
}
