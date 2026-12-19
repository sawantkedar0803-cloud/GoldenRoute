import { needs } from "../operations";
import { readiness } from "../readiness";
import { type Candidate, candidates, type Recommendation, recommend } from "../recommendation";
import { type Config, generate, random } from "./generator";
export const methods = ["nearest", "fastest", "fastestEligible", "goldenRoute"] as const;
export const names = ["Geographical", "Shortest travel", "Nearest eligible", "GoldenRoute"];
export const levels = ["Accurate", "Travel 10%", "Travel 20%", "Travel 30%", "Prep 20%", "Combined", "Resource loss"];
export function select(r: Recommendation) {
  const all = candidates(r);
  return methods.map((method) => {
    const c = all.find((h) => h.hospitalId === r.baselines[method]?.hospitalId);
    const mismatch = !!c?.missingResources.some((k) => !["intake", "department"].includes(k));
    const verify = !!c?.warnings.length;
    const blocked = c?.estimatedTravelMinutes === null;
    let outcome = "Eligible";
    if (!c) outcome = "Abstain";
    else if (mismatch) outcome = "Mismatch";
    else if (c.status === "INELIGIBLE") outcome = "Closed";
    else if (verify) outcome = "Verify";
    else if (blocked) outcome = "Blocked";
    return {
      hospital: c?.hospitalId ?? null,
      travel: c?.estimatedTravelMinutes ?? null,
      ready: c?.estimatedReadyMinutes ?? null,
      mismatch,
      verify,
      blocked,
      outcome,
    };
  });
}
export function realised(all: Candidate[], choices: ReturnType<typeof select>, seed: number, level: number) {
  const rand = random(seed ^ 0x53affbad);
  const times = new Map<string, number>();
  const lost = new Set<string>();
  for (const c of [...all].sort((a, b) => a.hospitalId.localeCompare(b.hospitalId))) {
    const delta = 2 * rand() - 1;
    const prep = 2 * rand() - 1;
    const loss = rand() < 0.1;
    if (!c.timing || c.estimatedTravelMinutes == null) continue;
    if (level === 6 && loss) {
      lost.add(c.hospitalId);
      continue;
    }
    const t = c.estimatedTravelMinutes * (1 + delta * [0, 0.1, 0.2, 0.3, 0, 0.2, 0][level]);
    const p = c.timing.preparationMinutes * (1 + prep * ([4, 5].includes(level) ? 0.2 : 0));
    times.set(c.hospitalId, readiness(t, p, c.timing.specialistMinutes, 0).estimatedReadyMinutes);
  }
  const best = Math.min(...times.values());
  return choices.map((c) => {
    const value = times.get(c.hospital ?? "") ?? null;
    return { value, loss: lost.has(c.hospital ?? ""), regret: value == null ? null : value - best };
  });
}
export function evaluate(config: Config, index: number) {
  const { input, condition, seed } = generate(config, index);
  const start = performance.now();
  const result = recommend(input);
  const elapsed = performance.now() - start;
  const choices = select(result);
  const trials = levels.map((_, i) => realised(candidates(result), choices, seed, i));
  const { id, locality, category } = input.emergency;
  return {
    elapsed,
    row: { index, id, condition, locality, category, requirements: needs(input.emergency), choices, trials },
  };
}
export type Row = ReturnType<typeof evaluate>["row"];
