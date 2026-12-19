import { recommend } from "../recommendation";
import { evaluate, levels, names, type Row } from "./evaluator";
import { type Config, conditions, generate, validate } from "./generator";
import { stressSuite } from "./stress";
export const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
export const mean = (v: number[]) => (v.length ? sum(v) / v.length : null);
export const values = (v: (number | null)[]) => v.filter((x) => x != null);
export function quantile(v: number[], q = 0.5) {
  if (!v.length) return null;
  const sorted = [...v].sort((a, b) => a - b);
  const i = (v.length - 1) * q;
  const lower = sorted[Math.floor(i)];
  return lower + (sorted[Math.ceil(i)] - lower) * (i % 1);
}
export function paired(data: [number | null, number | null][]) {
  const pairs = data.filter((p): p is [number, number] => p[0] != null && p[1] != null);
  const base = pairs.map((p) => p[0]);
  const gr = pairs.map((p) => p[1]);
  const diffs = pairs.map(([b, g]) => b - g);
  return {
    n: pairs.length,
    baseline: mean(base),
    golden: mean(gr),
    wins: diffs.filter((x) => x > 0).length,
    ties: diffs.filter((x) => !x).length,
    losses: diffs.filter((x) => x < 0).length,
    difference: mean(diffs),
    median: quantile(diffs),
    percent: sum(base) ? (100 * sum(diffs)) / sum(base) : null,
  };
}
export function compare(rows: Row[], i = 2) {
  const pairs = paired(rows.map((r) => [r.choices[i].ready, r.choices[3].ready]));
  const trades = rows.flatMap((r) => {
    const a = r.choices[i],
      b = r.choices[3];
    if (
      a.ready == null ||
      b.ready == null ||
      a.travel == null ||
      b.travel == null ||
      a.travel >= b.travel ||
      a.ready <= b.ready
    )
      return [];
    return [{ extra: b.travel - a.travel, gain: a.ready - b.ready }];
  });
  return {
    method: names[i],
    ...pairs,
    trades: trades.length,
    extra: mean(trades.map((x) => x.extra)),
    gain: mean(trades.map((x) => x.gain)),
  };
}
export function summarize(rows: Row[]) {
  const strategies = names.map((method, i) => {
    const choices = rows.map((r) => r.choices[i]);
    const ready = values(choices.map((x) => x.ready));
    const travel = values(choices.map((x) => x.travel));
    const count = (outcome: string) => choices.filter((x) => x.outcome === outcome).length;
    return {
      method,
      total: rows.length,
      eligible: ready.length,
      mismatch: count("Mismatch"),
      closed: count("Closed"),
      verify: choices.filter((x) => x.verify).length,
      blocked: choices.filter((x) => x.blocked).length,
      abstain: count("Abstain"),
      onlyVerify: count("Verify"),
      onlyBlocked: count("Blocked"),
      travelN: travel.length,
      travel: mean(travel),
      medianTravel: quantile(travel),
      ready: mean(ready),
      median: quantile(ready),
      p90: quantile(ready, 0.9),
    };
  });
  const pairs = [0, 1, 2].map((i) => compare(rows, i));
  const groups = conditions.flatMap((condition) => {
    const set = rows.filter((r) => r.condition === condition);
    return set.length ? [{ condition, total: set.length, ...compare(set) }] : [];
  });
  const sensitivity = levels.map((level, i) => {
    const trials = rows.map((r) => r.trials[i]);
    const complete = trials.filter((t) => t[2].value != null && t[3].value != null);
    const times = (j: number) => values(complete.map((t) => t[j].value));
    return {
      level,
      ...paired(trials.map((t) => [t[2].value, t[3].value])),
      medianBase: quantile(times(2)),
      medianGolden: quantile(times(3)),
      baseLoss: trials.filter((t) => t[2].loss).length,
      resourceLoss: trials.filter((t) => t[3].loss).length,
      suboptimal: trials.filter((t) => (t[3].regret ?? 0) > 0).length,
      regret: mean(values(trials.map((t) => t[3].regret))),
    };
  });
  return { strategies, pairs, groups, sensitivity };
}
export async function run(config: Config, progress?: (done: number) => Promise<void>) {
  validate(config);
  const warmup = generate(config, 0).input;
  for (let i = 0; i < 10; i++) recommend(warmup);
  const rows: Row[] = [];
  const times: number[] = [];
  for (let i = 0; i < config.count; i++) {
    const { row, elapsed } = evaluate(config, i);
    rows.push(row);
    times.push(elapsed);
    if (progress && i % 10 === 9) await progress(i + 1);
  }
  return {
    version: "GR6.1",
    config: { ...config },
    rows,
    ...summarize(rows),
    stress: stressSuite(),
    runtime: { total: sum(times), mean: mean(times), median: quantile(times), p95: quantile(times, 0.95) },
    executed: new Date().toISOString(),
  };
}
export type Result = Awaited<ReturnType<typeof run>>;
