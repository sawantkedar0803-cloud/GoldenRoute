import { minute, reference } from "../../lib/goldenroute/constants";
import { effectiveCapacity, eligibility } from "../../lib/goldenroute/eligibility";
import { checklist, requests } from "../../lib/goldenroute/operations";
import { freshness } from "../../lib/goldenroute/readiness";
import { loadConflict } from "../../stores/goldenroute/conflict";
import { createGoldenRouteStore } from "../../stores/goldenroute/goldenroute-store";
import { decode, encode } from "../../stores/goldenroute/session";
import assert from "node:assert/strict";
import { test } from "node:test";

function setup() {
  const store = createGoldenRouteStore();
  loadConflict(store);
  const read = store.getState;
  const a = read();
  const s = () => read().snapshot;
  const h = () => s().hospitals[4];
  const free = () => effectiveCapacity(h(), s()).icu;
  const hold = () => s().reservations[0];
  const accept = () => a.acceptEmergency("R1");
  const update = (available: number) =>
    a.updateHospitalResources("H005", { capacity: { ...h().capacity, icu: { total: 8, available } } });
  const restore = () => {
    const other = createGoldenRouteStore();
    other.getState().restore(encode(read()));
    return other.getState();
  };
  return { read, a, s, h, free, hold, accept, update, restore };
}
test("inbox isolated by hospital", () => {
  const { s } = setup();
  assert.equal(requests(s(), "H005").length, 2);
  assert.equal(requests(s(), "H007").length, 0);
});
test("two pending consume nothing", () => assert.equal(setup().free(), 1));
test("acceptance reserves last bed", () => {
  const { accept, free } = setup();
  assert.ok(accept().ok);
  assert.equal(free(), 0);
});
test("acceptance marks transport", () => {
  const { accept, read } = setup();
  accept();
  assert.equal(read().emergencies[0].status, "transport");
});
test("duplicate acceptance idempotent", () => {
  const { accept, s } = setup();
  accept();
  accept();
  assert.equal(s().reservations.filter((r) => r.state === "confirmed").length, 1);
});
test("recheck after capacity drops", () => {
  const { update, a, accept } = setup();
  update(0);
  a.verifyAvailability("H005");
  assert.equal(accept().ok, false);
});
test("rejection reason and note", () => {
  const { a, hold } = setup();
  assert.ok(!a.rejectEmergency("E001", "H005", ""));
  a.rejectEmergency("E001", "H005", "Preparation delay", "Room busy");
  assert.match(hold().rejection ?? "", /Room busy/);
  assert.equal(hold().decidedAt, reference);
});
test("rejection promotes backup", () => {
  const { a, read } = setup();
  const backup = read().results.E001.backups[0];
  a.rejectEmergency("E001", "H005", "Operational reason");
  assert.equal(read().results.E001.primary?.hospitalId, backup.hospitalId);
  assert.equal(read().destinations.E001, undefined);
});
test("decline does not add capacity", () => {
  const { a, free } = setup();
  a.rejectEmergency("E001", "H005");
  assert.equal(free(), 1);
});
for (const value of [0.5, -1, 9, NaN])
  test(`invalid capacity ${value}`, () => {
    const { update, free } = setup();
    assert.throws(() => update(value));
    assert.equal(free(), 1);
  });
test("specialist update", () => {
  const { a, h } = setup();
  a.updateSpecialistAvailability("H005", "neurologist", { status: "unknown", confirmed: false, minutes: null });
  assert.equal(h().specialists.neurologist.status, "unknown");
});
test("facility outage retains capability", () => {
  const { a, h } = setup();
  a.updateHospitalResources("H005", {
    facilities: { ...h().facilities, CT: { installed: true, status: "unavailable" } },
  });
  assert.equal(h().facilities.CT.status, "unavailable");
  assert.ok(h().facilities.CT.installed);
});
test("stale data only refreshed by full review", () => {
  const { a, s } = setup();
  const check = () => freshness(s().hospitals[2], s().settings).status;
  a.updateHospitalResources("H003", { workload: "high" });
  assert.equal(check(), "STALE");
  a.verifyAvailability("H003");
  assert.equal(check(), "VERIFIED");
});
test("recommendations rerank on change", () => {
  const { update, read } = setup();
  update(0);
  assert.notEqual(read().results.E001.primary?.hospitalId, "H005");
});
test("second allocation denied with explanation", () => {
  const { a, accept } = setup();
  accept();
  assert.match(a.acceptEmergency("R2").reason, /last ICU bed/);
});
test("first allocation preserved after failed attempt", () => {
  const { a, accept, hold, free } = setup();
  accept();
  const before = hold();
  a.acceptEmergency("R2");
  assert.deepEqual(hold(), before);
  assert.equal(free(), 0);
});
test("release restores one bed", () => {
  const { a, accept, free } = setup();
  accept();
  a.releaseReservation("R1");
  assert.equal(free(), 1);
});
test("expiry uses simulation time", () => {
  const { a, accept, free } = setup();
  accept();
  a.expireReservations(reference + 15 * minute);
  assert.equal(free(), 1);
});
test("arrival protects against timed release", () => {
  const { a, accept, free } = setup();
  accept();
  a.markArrived("R1");
  a.expireReservations(reference + 17 * minute);
  assert.equal(free(), 0);
});
test("handover remains occupied", () => {
  const { a, accept, free, read } = setup();
  accept();
  a.markArrived("R1");
  a.releaseReservation("R1", "completed");
  assert.equal(free(), 0);
  assert.equal(read().emergencies[0].status, "completed");
});
test("duplicate completion and explicit occupancy restoration", () => {
  const { a, accept, free } = setup();
  accept();
  a.markArrived("R1");
  a.releaseReservation("R1", "completed");
  a.releaseReservation("R1", "completed");
  assert.equal(free(), 0);
  assert.ok(a.restoreOccupancy("R1"));
  assert.ok(!a.restoreOccupancy("R1"));
  assert.equal(free(), 1);
});
test("checklist and readiness restored", () => {
  const { a, accept, restore } = setup();
  accept();
  assert.ok(!a.updatePreparation("R1", [], "Ready to receive"));
  const tasks = checklist(a.emergencies[0]);
  a.updatePreparation("R1", tasks, "Ready to receive");
  assert.deepEqual(restore().snapshot.reservations[0].tasks, tasks);
});
test("activity includes hospital and reservation", () => {
  const { read, accept } = setup();
  accept();
  const last = read().history.at(-1);
  assert.equal(last?.hospitalId, "H005");
  assert.equal(last?.reservationId, "R1");
});
test("another hospital update preserves held bed", () => {
  const { a, accept, free } = setup();
  accept();
  a.verifyAvailability("H007");
  assert.equal(free(), 0);
});
test("reset clears saved cases", () => {
  const { a, restore } = setup();
  a.resetSimulation();
  assert.equal(restore().emergencies.length, 0);
  assert.equal(restore().snapshot.hospitals.length, 20);
});
test("session restores pending request", () => assert.equal(setup().restore().snapshot.alerts[0].state, "pending"));
test("corrupt storage and old version rejected", () => {
  assert.throws(() => decode("{"));
  assert.throws(() => decode('{"version":3}'));
});
test("released stays released", () => {
  const { a, accept, restore } = setup();
  accept();
  a.releaseReservation("R1");
  assert.equal(restore().snapshot.reservations[0].state, "released");
});
test("active request remains accepted after restore", () => {
  const { accept, restore } = setup();
  accept();
  assert.equal(restore().snapshot.alerts[0].state, "accepted");
});
test("own hold satisfies case without double deduction", () => {
  const { accept, read, s, h } = setup();
  accept();
  assert.ok(eligibility(h(), read().emergencies[0], s()).requiredResourceMatch);
  assert.equal(read().results.E001.primary?.hospitalId, "H005");
});
test("gross capacity reduction flags ongoing commitment", () => {
  const { accept, update, hold, read } = setup();
  accept();
  update(0);
  assert.equal(hold().state, "confirmed");
  assert.notEqual(read().results.E001.primary?.hospitalId, "H005");
});
test("occupied capacity is distinct from a live hold", () => {
  const { a, accept, read, h, s } = setup();
  accept();
  a.markArrived("R1");
  a.releaseReservation("R1", "completed");
  assert.equal(eligibility(h(), read().emergencies[1], s()).reasons[0].code, "ICU_UNAVAILABLE");
});
test("cannot decline a confirmed hold", () => {
  const { a, accept, hold } = setup();
  accept();
  assert.equal(a.rejectEmergency("E001", "H005"), false);
  assert.equal(hold().state, "confirmed");
});
