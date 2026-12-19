import { demos, editDraft, newDraft, scenarioSeed } from "../../data/goldenroute/scenario-seed";
import { emergencySchema } from "../../lib/goldenroute/model";
import { ranked } from "../../lib/goldenroute/recommendation";
import { fetchRoad, parseRoad } from "../../lib/goldenroute/road";
import { createGoldenRouteStore } from "../../stores/goldenroute/goldenroute-store";
import assert from "node:assert/strict";
import { test } from "node:test";

function setup(n = 1) {
  const { snapshot, emergency: e } = scenarioSeed(n);
  const store = createGoldenRouteStore();
  const a = store.getState();
  a.resetSimulation(snapshot);
  a.createEmergency(e);
  const read = () => a.evaluateHospitals(e.id);
  return { store, a, e, read };
}
test("case created once", () => {
  const { store, a, e } = setup();
  assert.throws(() => a.createEmergency(e));
  assert.equal(store.getState().emergencies.length, 1);
});
test("require positive confirmation", () =>
  assert.ok(!emergencySchema.safeParse({ ...newDraft().request, crewConfirmed: false }).success));
test("invalid pickup", () =>
  assert.ok(!emergencySchema.safeParse({ ...newDraft().request, pickup: { latitude: 0, longitude: 182 } }).success));
test("moving pickup invalidates review", () => {
  const d = editDraft({ ...newDraft(), confirmed: true, dirty: false }, { pickup: { latitude: 19, longitude: 73 } });
  assert.ok(d.dirty && !d.confirmed);
});
test("ordered eligible list", () => {
  const list = ranked(setup().read());
  assert.ok(list.every((c, i) => c.rank === i + 1));
});
test("primary presentation", () => {
  const c = setup().read().primary;
  assert.deepEqual(
    [c?.name, c?.locality, c?.estimatedTravelMinutes, c?.hospitalPreparationMinutes, c?.estimatedReadyMinutes],
    ["Lifecrest Hospital", "Chembur", 8, 10, 10],
  );
});
test("backup selectable", () => {
  const { a, e, store } = setup();
  a.selectDestination(e.id, "H002");
  assert.equal(store.getState().destinations[e.id], "H002");
});
test("unavailable blocked", () => {
  const { a, e } = setup();
  assert.throws(() => a.selectDestination(e.id, "H001"));
  assert.equal(a.sendPreAlert(e.id, "H001"), undefined);
});
test("verification separated", () => {
  const { a, e, read } = setup();
  assert.throws(() => a.selectDestination(e.id, read().verification[0].hospitalId));
});
test("pre-alert recorded", () => {
  const { a, e, store } = setup();
  a.sendPreAlert(e.id, "H007");
  assert.equal(store.getState().snapshot.alerts[0].state, "pending");
});
test("double click", () => {
  const { a, e, store } = setup();
  assert.equal(a.sendPreAlert(e.id, "H007"), a.sendPreAlert(e.id, "H007"));
  assert.equal(store.getState().snapshot.reservations.length, 1);
});
test("pending holds nothing", () => {
  const { a, e, read } = setup();
  const before = read().primary?.effectiveCapacity;
  a.sendPreAlert(e.id, "H007");
  assert.deepEqual(read().primary?.effectiveCapacity, before);
});
test("revision preserves history and clears choice", () => {
  const { a, e, store } = setup();
  a.selectDestination(e.id, "H007");
  const id = a.sendPreAlert(e.id, "H007");
  assert.ok(id);
  assert.throws(() => a.updateEmergency(e));
  a.releaseReservation(id, "cancelled");
  a.updateEmergency({ ...e, resources: { icu: 2 } });
  assert.equal(store.getState().destinations[e.id], undefined);
  assert.equal(store.getState().snapshot.reservations[0].state, "cancelled");
  assert.equal(a.acceptEmergency(id).ok, false);
});
test("interactive seed loading", () => {
  for (const [n] of demos) assert.equal(setup(n).read().evaluated, n === 2 ? 2 : 20);
});
test("restore normal demo", () => {
  const { a, store } = setup(2);
  a.resetSimulation();
  assert.equal(store.getState().snapshot.hospitals.length, 20);
  assert.equal(store.getState().snapshot.settings.comparison, undefined);
});
test("traffic change", () => {
  const { a, read } = setup();
  const before = read().primary?.estimatedReadyMinutes;
  a.updateSettings({ traffic: "severe" });
  assert.notEqual(read().primary?.estimatedReadyMinutes, before);
});
test("blocked selection remains visible without rerouting", () => {
  const { a, e, read, store } = setup();
  a.selectDestination(e.id, "H007");
  a.updateSettings({ closed: ["Sion-Panvel"] });
  assert.equal(store.getState().destinations[e.id], "H007");
  assert.notEqual(read().primary?.hospitalId, "H007");
  assert.equal(a.sendPreAlert(e.id, "H007"), undefined);
});
const origin = newDraft().request.pickup;
const dest = { latitude: 19.05, longitude: 72.9 };
const data = {
  code: "Ok",
  routes: [
    {
      distance: 3200,
      duration: 366,
      geometry: {
        type: "LineString",
        coordinates: [
          [72.88, 19.07],
          [72.9, 19.05],
        ],
      },
    },
  ],
};
test("request failure retains local timing", async () => {
  const { read } = setup();
  assert.equal(
    await fetchRoad(origin, dest, new AbortController().signal, async () => {
      throw Error("offline");
    }),
    undefined,
  );
  assert.equal(read().primary?.estimatedTravelMinutes, 8);
});
test("bad geometry rejected", () =>
  assert.throws(() => parseRoad({ code: "Ok", routes: [{ distance: 1, duration: 1 }] })));
test("stale road response ignored", async () => {
  const c = new AbortController();
  assert.equal(
    await fetchRoad(origin, dest, c.signal, async () => {
      c.abort();
      return Response.json(data);
    }),
    undefined,
  );
});
test("OSRM coordinate conversion", () => assert.deepEqual(parseRoad(data).line[0], [19.07, 72.88]));
test("Kurla regression", () =>
  assert.deepEqual(
    ranked(setup().read())
      .slice(0, 3)
      .map((c) => [c.hospitalId, c.estimatedReadyMinutes]),
    [
      ["H007", 10],
      ["H002", 11],
      ["H005", 17],
    ],
  ));
test("controlled comparison", () => assert.equal(setup(2).read().baselines.fastestEligible?.differenceMinutes, 13));
test("capacity stress", () => assert.equal(setup(8).read().primary, null));
test("shared store survives subscriber switch", () => {
  const { store, a, e } = setup();
  let updates = 0;
  const stop = store.subscribe(() => {
    updates++;
  });
  a.sendPreAlert(e.id, "H007");
  stop();
  assert.equal(updates, 1);
  assert.equal(store.getState().snapshot.alerts[0].emergencyId, e.id);
});
