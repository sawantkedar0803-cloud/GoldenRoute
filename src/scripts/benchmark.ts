import { files } from "../lib/goldenroute/benchmark/exports";
import { defaults } from "../lib/goldenroute/benchmark/generator";
import { run } from "../lib/goldenroute/benchmark/metrics";
import { mkdirSync, writeFileSync } from "node:fs";

function table(rows: Record<string, unknown>[]) {
  const headers = Object.keys(rows[0]);
  return [headers, headers.map(() => "---"), ...rows.map((row) => headers.map((k) => row[k]))]
    .map(
      (row) =>
        `| ${row.map((x) => (typeof x === "number" && !Number.isInteger(x) ? x.toFixed(2) : (x ?? "N/A"))).join(" | ")} |`,
    )
    .join("\n");
}
async function main() {
  const count = Number(process.argv[2] ?? defaults.count),
    seed = Number(process.argv[3] ?? defaults.seed);
  const r = await run({ ...defaults, count, seed });
  const standard = count === defaults.count && seed === defaults.seed;
  const base = "docs/goldenroute/";
  const dir = `${base}results/${standard ? "" : `${count}-${seed}/`}`;
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files(r))) writeFileSync(dir + name, text);
  const a = r.strategies[0],
    p = r.pairs[2],
    u = r.sensitivity[5];
  const report = [
    "# GoldenRoute synthetic benchmark",
    `${count} independent cases · Seed ${seed} · Balanced · ${r.version} · ${r.executed}`,
    "Each case uses one offline recommendation over 20 fictional sites. The alternatives select by straight-line distance, shortest reachable travel or shortest eligible travel. GoldenRoute minimises parallel readiness. See [experiment methodology](EXPERIMENT_METHODOLOGY.md).",
    "## Three presentation findings",
    `- The geographical choice missed a confirmed requirement in ${a.mismatch} of ${count} cases. GoldenRoute abstained in ${r.strategies[3].abstain} cases.`,
    `- Against nearest eligible, mean estimated readiness was earlier by ${p.difference?.toFixed(2) ?? "N/A"} minutes across ${p.n} pairs. There were ${p.ties} ties.`,
    `- With combined travel and preparation uncertainty, GoldenRoute was later in ${u.losses} of ${u.n} pairs.`,
    "## Selection counts and estimated minutes",
    table(r.strategies),
    "Travel uses travelN observations. Readiness uses eligible observations. Verify and blocked are independent flags. OnlyVerify and onlyBlocked are exclusive chart counts.",
    "## Paired comparisons with GoldenRoute",
    table(r.pairs),
    "Positive differences favour GoldenRoute. Extra and gain are minutes among longer trips with earlier readiness.",
    "## Distribution and nearest eligible comparison",
    table(r.groups),
    "## Realised sensitivity versus nearest eligible",
    table(r.sensitivity),
    "Resource losses count previously eligible destinations that failed. Suboptimal and regret use surviving GoldenRoute decisions.",
    "## Local reservation conflict simulation",
    table(r.stress),
    "## Local engine time in milliseconds",
    table([r.runtime]),
    "## Limits",
    "These results describe synthetic decisions. Minimising readiness and filtering eligibility make estimated wins and low mismatch expected by design. There is no measured clinical benefit, real Mumbai validation, transfer penalty or distributed concurrency guarantee. Runtime varies by machine.",
  ].join("\n\n");
  writeFileSync(`${standard ? base : dir}BENCHMARK_RESULTS.md`, `${report}\n`);
  console.log(report);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
