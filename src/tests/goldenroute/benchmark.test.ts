import { scenarioSeed } from "../../data/goldenroute/scenario-seed";
import { runScenario } from "../../data/goldenroute/scenarios";
import { evaluate, realised, select } from "../../lib/goldenroute/benchmark/evaluator";
import { csv, files } from "../../lib/goldenroute/benchmark/exports";
import { defaults, generate, validate } from "../../lib/goldenroute/benchmark/generator";
import { mean, paired, quantile, run, summarize } from "../../lib/goldenroute/benchmark/metrics";
import { stressSuite } from "../../lib/goldenroute/benchmark/stress";
import { inputSchema } from "../../lib/goldenroute/model";
import { readiness } from "../../lib/goldenroute/readiness";
import { candidates, recommend } from "../../lib/goldenroute/recommendation";
import { createGoldenRouteStore } from "../../stores/goldenroute/goldenroute-store";
import { encode } from "../../stores/goldenroute/session";
import assert from "node:assert/strict";
import { test } from "node:test";

const config = { ...defaults, count: 100 };
const input = generate(config, 0).input;
const rows = Array.from({ length: 100 }, (_, i) => evaluate(config, i).row);
const summary = summarize(rows);
const stress = stressSuite();
const example = paired([
  [10, 6],
  [2, 2],
  [3, 5],
  [null, 0],
  [0, null],
]);
test("same seed reproduces complete input", () => assert.deepEqual(generate(config, 0).input, input));
test("seed changes pickup", () =>
  assert.notDeepEqual(generate({ ...config, seed: 4 }, 0).input.emergency.pickup, input.emergency.pickup));
test("invalid seed and size rejected", () => {
  for (const seed of [-1, 0.2, 2 ** 32, NaN]) assert.throws(() => validate({ ...config, seed }));
  assert.throws(() => validate({ ...config, count: 0 }));
});
test("all strata validate", () => {
  for (let i = 0; i < 16; i++) inputSchema.parse(generate(config, i).input);
});
test("capacity respects total", () => {
  for (const h of input.snapshot.hospitals)
    for (const c of Object.values(h.capacity)) assert.ok((c.available ?? 0) <= c.total);
});
test("shared inputs remain immutable", () => {
  const copy = structuredClone(input);
  select(recommend(input));
  assert.deepEqual(input, copy);
});
test("experiment cannot mutate operational state", async () => {
  const s = createGoldenRouteStore();
  s.getState().createEmergency(scenarioSeed(1).emergency);
  const before = encode(s.getState());
  await run(config);
  assert.equal(encode(s.getState()), before);
});
const two = select(runScenario(2).after);
test("geography ignores missing ICU", () => assert.equal(select(runScenario(1).after)[0].hospital, "H001"));
test("fastest travel ignores prep", () => assert.equal(two[1].travel, 7));
test("nearest eligible selects shorter eligible route", () => assert.equal(two[2].hospital, "H004"));
test("production primary preserved", () => assert.equal(two[3].hospital, runScenario(2).after.primary?.hospitalId));
test("confirmed mismatch", () => assert.ok(select(runScenario(1).after)[0].mismatch));
test("stale is verification not confirmed shortage", () => {
  const c = select(runScenario(3).after)[0];
  assert.ok(c.verify);
  assert.ok(!c.mismatch);
});
test("closure flagged independently", () => assert.ok(select(runScenario(5).after)[0].blocked));
test("abstention carries no time", () => {
  const c = select(runScenario(8).after)[3];
  assert.equal(c.outcome, "Abstain");
  assert.equal(c.ready, null);
});
test("null pairs excluded", () => assert.equal(example.n, 3));
test("mean counts zero", () => assert.equal(mean([0, 2, 4]), 2));
test("median even and odd", () => {
  assert.equal(quantile([9, 2, 4]), 4);
  assert.equal(quantile([2, 6]), 4);
});
test("linear p90", () => assert.equal(quantile([0, 10], 0.9), 9));
test("paired signed mean", () => assert.equal(example.difference, 2 / 3));
test("relative advantage uses sum", () => assert.equal(example.percent, 200 / 15));
test("zero denominator", () => {
  assert.equal(paired([[0, 0]]).percent, null);
  assert.equal(mean([]), null);
  assert.equal(quantile([]), null);
});
test("negative differences retained", () => assert.equal(paired([[2, 4]]).difference, -2));
test("tie counted separately", () => assert.deepEqual([example.wins, example.ties, example.losses], [1, 1, 1]));
test("invalid selections excluded from mean", () => {
  const a = rows[0];
  const b = structuredClone(a);
  b.choices[0].ready = null;
  const c = structuredClone(a);
  c.choices[0].ready = 12;
  assert.equal(summarize([b, c]).strategies[0].ready, 12);
});
test("parallel preparation maximum", () => assert.equal(readiness(6, 12, 8, 0).estimatedReadyMinutes, 12));
test("reproducible uncertainty", () => assert.deepEqual(evaluate(config, 4).row.trials, rows[4].trials));
test("realisation cannot reselect", () => {
  const r = recommend(input);
  const decisions = select(r);
  const copy = structuredClone(decisions);
  realised(candidates(r), decisions, 99, 6);
  assert.deepEqual(decisions, copy);
});
test("same site same realised conditions", () => {
  for (const row of rows)
    if (row.choices[2].hospital === row.choices[3].hospital) for (const t of row.trials) assert.deepEqual(t[2], t[3]);
});
test("regret nonnegative and zero with accurate estimates", () => {
  for (const r of rows) {
    assert.equal(r.trials[0][3].regret ?? 0, 0);
    for (const t of r.trials) assert.ok((t[3].regret ?? 0) >= 0);
  }
});
test("combined uncertainty includes a baseline win", () => assert.ok(summary.sensitivity[5].losses > 0));
test("estimated ties preserved", () => assert.ok(summary.pairs[2].ties > 0));
test("capacity bounded in both orders", () => {
  for (const x of stress) {
    assert.equal(x.success, x.beds);
    assert.equal(x.negative, 0);
    assert.equal(x.success + x.blocked, x.requests);
  }
});
test("repeated confirmation idempotent", () => assert.ok(stress.every((x) => x.duplicates === 0)));
test("release restores one bed", () => assert.ok(stress.every((x) => x.released === 1)));
test("handover occupies until restoration", () =>
  assert.ok(stress.every((x) => x.occupied === 1 && x.restored === (x.occupiedFree ?? 0) + 1)));
test("scenario breakdown partitions sample", () =>
  assert.equal(
    summary.groups.reduce((n, x) => n + x.total, 0),
    100,
  ));
test("CSV quotes commas, newlines and quotes", () => assert.equal(csv([{ v: 'a,"b"\nc' }]), '"v"\r\n"a,""b""\nc"'));
test("JSON round trip", async () => {
  const result = await run(config);
  assert.deepEqual(JSON.parse(files(result)["experiment.json"]).pairs, result.pairs);
});
test("repeated execution operational equality", async () => {
  const a = await run(config);
  const b = await run(config);
  assert.deepEqual(a.rows, b.rows);
  assert.deepEqual(a.sensitivity, b.sensitivity);
});
test("curated scenarios restore equivalent decisions", () => {
  for (let i = 1; i <= 10; i++) {
    const x = runScenario(i);
    const s = createGoldenRouteStore();
    s.getState().restore(x.session);
    assert.deepEqual(s.getState().results[x.emergency.id].primary, x.after.primary);
  }
});
test("exclusive outcomes partition all cases", () => {
  for (const x of summary.strategies)
    assert.equal(x.eligible + x.mismatch + x.closed + x.onlyVerify + x.onlyBlocked + x.abstain, x.total);
});
