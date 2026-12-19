import { scenarioSeed } from "../../data/goldenroute/scenario-seed";
import { minute } from "../../lib/goldenroute/constants";
import { contextId, network, timeline } from "../../lib/goldenroute/network";
import { createGoldenRouteStore } from "../../stores/goldenroute/goldenroute-store";
import { loadNetworkDemo } from "../../stores/goldenroute/network-demo";
import { encode } from "../../stores/goldenroute/session";
import assert from "node:assert/strict";
import { test } from "node:test";

const store = createGoldenRouteStore();
loadNetworkDemo(store);
const saved = encode(store.getState());
const n = network(store.getState());
const s = n.stats;
function fresh() {
  const a = createGoldenRouteStore();
  a.getState().restore(saved);
  return a.getState;
}
test("network counts live cases", () => assert.equal(s.active, 7));
test("completed handovers leave active cases", () => {
  assert.equal(s.completed, 1);
  assert.ok(!n.live.some((c) => c.e.id === "E008"));
});
test("count unique ambulance references even in legacy data", () => {
  const a = fresh()();
  assert.equal(
    network({ ...a, emergencies: a.emergencies.map((e) => ({ ...e, ambulanceId: "A01" })) }).stats.assigned,
    1,
  );
});
test("pending excludes confirmed and rejected", () => assert.equal(s.pending, 3));
test("only confirmed holds are active", () => assert.equal(s.holds, 2));
test("effective network ICU", () => {
  assert.equal(s.icu, 45);
  assert.equal(s.reserved, 2);
});
test("restore adds exactly occupied units", () => {
  const read = fresh();
  read().restoreOccupancy("R7");
  assert.equal(network(read()).stats.icu, s.icu + 1);
});
test("requests and alerts never count as extra cases", () => {
  const read = fresh();
  read().sendPreAlert("E001", "H007");
  assert.equal(network(read()).stats.active, 7);
  assert.equal(network(read()).stats.pending, 3);
});
test("empty case population", () => {
  const m = network(createGoldenRouteStore().getState());
  assert.equal(m.stats.average, null);
  assert.equal(m.stats.active, 0);
});
test("manual coordination for unmet requirements", () => {
  const a = createGoldenRouteStore();
  a.getState().createEmergency(scenarioSeed(8).emergency);
  assert.ok(a.getState().issues.some((x) => x.type === "No eligible hospital"));
});
for (const [type, id] of [
  ["Response overdue", "E001"],
  ["Hospital rejection", "E003"],
  ["Reservation conflict", "E005"],
  ["Route disrupted", "E006"],
  ["Verification required", "E007"],
])
  test(`${type} references affected case`, () =>
    assert.deepEqual(
      n.alerts.filter((x) => x.type === type).map((x) => x.emergencyId),
      [id],
    ));
test("expiry warnings near deadline", () => {
  const read = fresh();
  read().expireReservations(n.settings.now + 12 * minute);
  assert.equal(network(read()).stats.expiring, 2);
});
test("unchanged condition keeps detection time", () => {
  const read = fresh();
  read().expireReservations(n.settings.now + minute);
  assert.equal(read().tracking[n.alerts[0].id].at, n.settings.now);
  assert.equal(new Set(read().issues.map((i) => i.id)).size, read().issues.length);
});
test("ack does not resolve and repeated ack does not log", () => {
  const read = fresh();
  const id = n.alerts[0].id;
  const before = read().history.length;
  read().acknowledge(id);
  read().acknowledge(id);
  assert.equal(read().history.length, before + 1);
  assert.equal(network(read()).alerts[0].ack, n.settings.now);
  assert.equal(read().tracking[id].resolved, undefined);
});
test("opening road resolves disruption", () => {
  const read = fresh();
  read().updateSettings({ closed: [] });
  assert.ok(!read().issues.some((i) => i.type === "Route disrupted"));
  assert.ok(read().tracking[n.alerts.find((a) => a.type === "Route disrupted")?.id ?? ""].resolved);
});
test("shared clock tick", () => {
  const read = fresh();
  read().setRunning(true);
  read().tick();
  assert.equal(read().snapshot.settings.now, n.settings.now + 1000);
});
test("paused tick no op", () => {
  const read = fresh();
  read().tick();
  assert.equal(read().snapshot.settings.now, n.settings.now);
});
test("expiry independent of mounted pages", () => {
  const read = fresh();
  read().expireReservations(n.settings.now + 16 * minute);
  assert.equal(network(read()).stats.holds, 0);
});
test("restore time and running", () => {
  const read = fresh();
  read().setRunning(true);
  read().tick();
  const other = fresh();
  other().restore(encode(read()));
  assert.equal(other().snapshot.settings.now, n.settings.now + 1000);
  assert.ok(other().running);
});
test("demo references survive validation", () => {
  assert.equal(n.fleet.length, 8);
  assert.equal(fresh()().snapshot.reservations.length, 7);
});
test("replay and reset deterministic", () => {
  const a = createGoldenRouteStore();
  const initial = encode(a.getState());
  loadNetworkDemo(a);
  assert.equal(encode(a.getState()), saved);
  a.getState().resetSimulation();
  assert.equal(encode(a.getState()), initial);
});
test("comparison snapshot site count", () => {
  const read = fresh();
  read().resetSimulation(scenarioSeed(2).snapshot);
  assert.equal(network(read()).stats.total, 2);
});
test("context validates IDs", () => {
  const ids = n.live.map((c) => c.e.id);
  assert.equal(contextId(ids, "E002"), "E002");
  assert.equal(contextId(ids, "E100"), undefined);
});
test("overview and restored dashboard metrics agree", () => assert.deepEqual(network(fresh()()).stats, s));
test("timeline newest first including simultaneous events", () => {
  const events = store.getState().history;
  const rows = timeline(events);
  assert.equal(rows[0], events.at(-1));
  assert.ok(rows.every((x, i) => !i || rows[i - 1].at >= x.at));
});
test("last ICU bed cannot be allocated twice", () => {
  const read = fresh();
  assert.equal(read().acceptEmergency("R5").ok, false);
  assert.equal(network(read()).stats.holds, 2);
});
test("parallel requests keep independent response timers and one active case", () => {
  const a = createGoldenRouteStore();
  const { emergency } = scenarioSeed(1);
  const actions = a.getState();
  actions.createEmergency(emergency);
  actions.sendPreAlert(emergency.id, "H007");
  actions.sendPreAlert(emergency.id, "H002");
  actions.expireReservations(actions.snapshot.settings.now + 3 * minute);
  const current = network(a.getState());
  assert.equal(current.stats.pending, 2);
  assert.equal(current.stats.active, 1);
  assert.equal(current.alerts.filter((x) => x.type === "Response overdue").length, 2);
});
test("crew cannot be double assigned", () => {
  const read = fresh();
  assert.throws(() => read().createEmergency({ ...scenarioSeed(1).emergency, id: "E999" }), /assigned/);
});
