import { GET } from "../../app/api/goldenroute/hospitals/route";
import { POST } from "../../app/api/goldenroute/recommend/route";
import { createSnapshot, sampleEmergency } from "../../data/goldenroute/fixtures";
import { runScenario } from "../../data/goldenroute/scenarios";
import { minute, reference } from "../../lib/goldenroute/constants";
import { effectiveCapacity, eligibility } from "../../lib/goldenroute/eligibility";
import { snapshotSchema } from "../../lib/goldenroute/model";
import { freshness, readiness } from "../../lib/goldenroute/readiness";
import { recommend } from "../../lib/goldenroute/recommendation";
import { haversine } from "../../lib/goldenroute/routing";
import { createGoldenRouteStore } from "../../stores/goldenroute/goldenroute-store";
import assert from "node:assert/strict";
import { test } from "node:test";

function setup() {
  const snapshot = createSnapshot();
  const emergency = sampleEmergency();
  const h = snapshot.hospitals[1];
  return {
    snapshot,
    emergency,
    h,
    check: () => eligibility(h, emergency, snapshot),
    run: () => recommend({ snapshot, emergency }),
  };
}
test("20 valid distinct hospitals", () => {
  const { snapshot } = setup();
  assert.equal(snapshotSchema.parse(snapshot).hospitals.length, 20);
  assert.equal(new Set(snapshot.hospitals.map((h) => h.locality)).size, 20);
});
test("one degree at equator", () =>
  assert.ok(Math.abs(haversine({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }) - 111.195) < 0.001));
test("invalid coordinate", () =>
  assert.throws(() => haversine({ latitude: 91, longitude: 1 }, sampleEmergency().pickup)));
for (const n of [-1, 9, 0.5])
  test(`invalid ICU count ${n}`, () => {
    const { h, run } = setup();
    h.capacity.icu.available = n;
    assert.throws(run);
  });
test("missing capacity", () => {
  const { h, check } = setup();
  delete h.capacity.icu.available;
  assert.equal(check().status, "VERIFICATION_REQUIRED");
});
test("all mandatory failures", () => {
  const { h, emergency, check } = setup();
  emergency.specialists = ["neurologist"];
  emergency.facilities = ["MRI"];
  emergency.blood = "O-";
  h.capacity.icu.available = 0;
  h.specialists.neurologist.status = "unavailable";
  h.facilities.MRI.status = "unavailable";
  h.blood["O-"] = "unavailable";
  assert.deepEqual(
    check().reasons.map((r) => r.code),
    ["ICU_UNAVAILABLE", "SPECIALIST_UNAVAILABLE", "FACILITY_UNAVAILABLE", "BLOOD_UNAVAILABLE"],
  );
});
test("unknown specialist", () => {
  const { h, emergency, check } = setup();
  emergency.specialists = ["cardiologist"];
  h.specialists.cardiologist.status = "unknown";
  assert.equal(check().status, "VERIFICATION_REQUIRED");
});
test("on call needs confirmed estimate", () => {
  const { h, emergency, check } = setup();
  emergency.specialists = ["cardiologist"];
  const c = h.specialists.cardiologist;
  c.status = "onCall";
  c.minutes = null;
  assert.equal(check().status, "VERIFICATION_REQUIRED");
  c.minutes = 23;
  assert.equal(check().mobilisation, 23);
});
for (const [age, status] of [
  [null, "UNKNOWN"],
  [-1, "UNKNOWN"],
  [5, "FRESH"],
  [5.01, "VERIFY"],
  [15, "VERIFY"],
  [15.01, "STALE"],
] as const)
  test(`age ${age} -> ${status}`, () => {
    const { h, snapshot } = setup();
    h.updatedAt = age === null ? null : reference - age * minute;
    h.verified = false;
    assert.equal(freshness(h, snapshot.settings).status, status);
  });
test("expired verification and stale zero capacity", () => {
  const { h, check } = setup();
  h.confirmedAt = reference - 20 * minute;
  assert.equal(check().status, "VERIFICATION_REQUIRED");
  h.updatedAt = h.confirmedAt;
  h.capacity.icu.available = 0;
  assert.equal(check().status, "VERIFICATION_REQUIRED");
  assert.match(check().reasons[1].message, /Last report/);
});
test("parallel preparation, delay and elapsed time", () => {
  const alert = { hospitalId: "H002", emergencyId: "E001", state: "accepted" as const, at: reference, delay: 3 };
  assert.equal(readiness(7, 25, 12, reference).estimatedReadyMinutes, 25);
  assert.equal(readiness(7, 25, 12, reference + 5 * minute, alert).estimatedReadyMinutes, 23);
  assert.equal(readiness(7, 8, 22, reference, alert).estimatedReadyMinutes, 25);
});
test("verification then stable ID breaks ties", () => {
  const { snapshot, h, run } = setup();
  snapshot.hospitals = [
    { ...h, id: "B" },
    { ...h, id: "A" },
    { ...h, id: "0", verified: false },
  ];
  assert.equal(run().primary?.hospitalId, "A");
  assert.deepEqual(
    run().backups.map((c) => c.hospitalId),
    ["B", "0"],
  );
  snapshot.hospitals.push(h, h);
  assert.throws(run);
});
test("candidate partition and explanations", () => {
  const r = setup().run();
  const all = [r.primary, ...r.backups, ...r.remaining, ...r.verification, ...r.ineligible, ...r.unreachable];
  assert.equal(new Set(all.map((c) => c?.hospitalId)).size, 20);
  assert.equal(all.length, 20);
  for (const c of all) {
    assert.ok(c);
    if (c.rank) assert.ok(c.selectionExplanation.includes(`readiness ${c.estimatedReadyMinutes} min`));
    else assert.ok(c.exclusionExplanation);
  }
});
function pending() {
  const store = createGoldenRouteStore();
  const a = store.getState();
  a.createEmergency(sampleEmergency());
  const id = a.sendPreAlert("E001", "H005");
  assert.ok(id);
  const free = () => {
    const s = store.getState().snapshot;
    return effectiveCapacity(s.hospitals[4], s).icu;
  };
  return { store, a, id, free };
}
test("pending, duplicate confirmation and cancellation", () => {
  const { a, id, free } = pending();
  assert.equal(free(), 1);
  assert.ok(a.acceptEmergency(id).ok);
  assert.ok(a.acceptEmergency(id).ok);
  assert.equal(free(), 0);
  a.releaseReservation(id, "cancelled");
  a.releaseReservation(id, "cancelled");
  assert.equal(free(), 1);
});
test("confirmed availability lasts five minutes and expires immediately after", () => {
  const { h, snapshot } = setup();
  h.updatedAt = reference - 5 * minute;
  h.confirmedAt = h.updatedAt;
  assert.equal(freshness(h, snapshot.settings).status, "VERIFIED");
  snapshot.settings.now++;
  assert.equal(freshness(h, snapshot.settings).status, "VERIFY");
});
test("a changed report invalidates verification and forces recheck on acceptance", () => {
  const { a, id, free } = pending();
  const h = a.snapshot.hospitals[4];
  a.updateHospitalResources(h.id, { capacity: { ...h.capacity, icu: { total: 8, available: 0 } } });
  assert.equal(a.acceptEmergency(id).ok, false);
  assert.equal(free(), 0);
});
test("snapshot expiry removes elapsed preparation credit", () => {
  const { a, id, store } = pending();
  a.acceptEmergency(id);
  const snapshot = structuredClone(store.getState().snapshot);
  snapshot.settings.now += 15 * minute;
  const h = snapshot.hospitals[4];
  h.updatedAt = snapshot.settings.now;
  h.confirmedAt = h.updatedAt;
  const r = recommend({ emergency: sampleEmergency(h), snapshot });
  assert.equal(r.primary?.reservationStatus, "expired");
  assert.equal(r.primary?.timing?.preparationMinutes, h.preparation);
});
test("expiry boundary", () => {
  const { a, id, free } = pending();
  a.acceptEmergency(id);
  a.expireReservations(reference + 15 * minute);
  assert.equal(free(), 1);
  assert.ok(!a.acceptEmergency(id).ok);
});
test("completed stays occupied", () => {
  const { a, id, free } = pending();
  a.acceptEmergency(id);
  a.releaseReservation(id, "completed");
  a.releaseReservation(id);
  a.expireReservations(reference + 30 * minute);
  assert.equal(free(), 0);
});
test("reset restores seed", () => {
  const { a, id, store } = pending();
  a.acceptEmergency(id);
  a.resetSimulation();
  assert.deepEqual(store.getState().snapshot, createSnapshot());
  assert.deepEqual(store.getState().results, {});
});
test("1 closest ICU missing", () => {
  const { after: r } = runScenario(1);
  assert.equal(r.baselines.nearest?.hospitalId, "H001");
  assert.equal(r.baselines.nearest?.suitable, false);
  assert.ok(r.primary);
  assert.equal(r.ineligible.find((c) => c.hospitalId === "H001")?.reasons[0].code, "ICU_UNAVAILABLE");
});
test("2 preparation beats proximity", () => {
  const { after: r } = runScenario(2);
  assert.equal(r.primary?.estimatedReadyMinutes, 12);
  assert.equal(r.backups[0].estimatedReadyMinutes, 25);
  assert.equal(r.baselines.fastestEligible?.differenceMinutes, 13);
});
test("3 nearby stale", () => {
  const { after: r } = runScenario(3);
  assert.equal(r.verification.find((c) => c.hospitalId === "H003")?.freshness.age, 35);
  assert.equal(r.primary?.freshness.status, "VERIFIED");
});
test("4 last ICU conflict", () => {
  const { after, confirmations } = runScenario(4);
  assert.deepEqual(
    confirmations.map((c) => c.ok),
    [true, false],
  );
  assert.ok(after.primary);
  assert.notEqual(after.primary.hospitalId, "H005");
  assert.equal(after.ineligible.find((c) => c.hospitalId === "H005")?.effectiveCapacity.icu, 0);
});
test("5 closure excludes route", () => {
  const { before, after } = runScenario(5);
  assert.equal(before.primary?.hospitalId, "H001");
  assert.ok(after.unreachable.some((c) => c.hospitalId === "H001"));
  assert.ok(after.primary);
});
test("6 peak reranks", () => {
  const { before, after } = runScenario(6);
  assert.ok(after.primary);
  assert.notEqual(before.primary?.hospitalId, after.primary.hospitalId);
});
test("7 rejection promotes next", () => {
  const { before, after, history } = runScenario(7);
  assert.equal(after.primary?.hospitalId, before.backups[0].hospitalId);
  assert.match(history.at(-1)?.event ?? "", /Declined/);
});
test("8 no safe fallback", () => {
  const { after } = runScenario(8);
  assert.equal(after.primary, null);
  assert.equal(after.backups.length, 0);
});
test("9 offline cache", () => {
  const { after } = runScenario(9);
  assert.equal(after.primary, null);
  assert.match(after.verification[0].freshness.message, /cached/);
});
test("10 acceptance changes subsequent recommendations", () => {
  const { before, after } = runScenario(10);
  assert.equal(before.primary?.hospitalId, "H005");
  assert.ok(after.ineligible.some((c) => c.reasons.some((r) => r.code === "RESOURCE_RESERVED")));
});
test("API seed, invalid bodies and valid snapshot", async () => {
  const send = (body: string) => POST(new Request("http://localhost", { method: "POST", body }));
  const { snapshot, emergency } = await GET().json();
  assert.equal((await send("{")).status, 400);
  assert.equal(
    (await send(JSON.stringify({ snapshot, emergency: { ...emergency, crewConfirmed: false } }))).status,
    422,
  );
  const response = await send(JSON.stringify({ snapshot, emergency }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), recommend({ snapshot, emergency }));
});

for (const n of [1, 4]) {
  const { emergency, after: r, confirmations } = runScenario(n);
  process.stdout.write(
    `${JSON.stringify({
      n,
      emergency,
      count: r.evaluated,
      primary: r.primary?.selectionExplanation,
      backup: r.backups[0]?.selectionExplanation,
      rejected: r.ineligible.map((c) => [c.hospitalId, c.exclusionExplanation]),
      confirmations,
    })}\n`,
  );
}
