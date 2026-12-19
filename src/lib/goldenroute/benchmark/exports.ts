import { methods } from "./evaluator";
import type { Result } from "./metrics";
export function csv(rows: Record<string, unknown>[]) {
  const keys = Object.keys(rows[0] ?? {});
  return [keys, ...rows.map((row) => keys.map((k) => row[k]))]
    .map((row) => row.map((x) => `"${String(x ?? "").replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
}
export function files(r: Result) {
  const meta = { ...r.config, version: r.version, executed: r.executed };
  const cases = r.rows.map(({ choices, trials, ...fields }) => ({
    ...meta,
    ...fields,
    ...Object.fromEntries(choices.flatMap((c, i) => Object.entries(c).map(([key, v]) => [`${methods[i]}_${key}`, v]))),
  }));
  const withMeta = (rows: object[]) => csv(rows.map((x) => ({ ...meta, ...x })));
  return {
    "cases.csv": csv(cases),
    "summary.csv": withMeta(r.strategies),
    "paired.csv": withMeta(r.pairs),
    "sensitivity.csv": withMeta(r.sensitivity),
    "stress.csv": withMeta(r.stress),
    "conditions.csv": withMeta(r.groups),
    "experiment.json": JSON.stringify(r),
  };
}
