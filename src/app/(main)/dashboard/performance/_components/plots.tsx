import { Bar, BarChart, CartesianGrid, Legend, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { names } from "@/lib/goldenroute/benchmark/evaluator";
import type { Result } from "@/lib/goldenroute/benchmark/metrics";

import { fmt } from "../../_components/experiment";

type Series = [string, string, number];
const pair: Series[] = [
  ["baseline", "Nearest eligible", 3],
  ["golden", "GoldenRoute", 4],
];
export function Plot({
  title,
  detail,
  data,
  series = pair,
  unit = "Minutes",
}: {
  title: string;
  detail: string;
  data: object[];
  series?: Series[];
  unit?: string;
}) {
  const config = Object.fromEntries(series.map(([key, label, n]) => [key, { label, color: `var(--chart-${n})` }]));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{detail}</CardDescription>
      </CardHeader>
      <CardContent className="min-w-0 px-3">
        <div className="overflow-x-auto">
          <ChartContainer className="h-64 w-full min-w-[520px]" config={config}>
            <BarChart data={data} margin={{ top: 15, right: 12, bottom: 4, left: 2 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={0}
                height={42}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                width={56}
                label={{ value: unit, angle: -90, position: "insideLeft" }}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Legend iconType="circle" itemSorter={null} />
              {series.map(([key, label]) => (
                <Bar
                  key={key}
                  dataKey={key}
                  name={label}
                  fill={`var(--color-${key})`}
                  maxBarSize={56}
                  radius={3}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  );
}
export function Outcomes({ r }: { r: Result }) {
  const fields = ["eligible", "mismatch", "closed", "onlyVerify", "onlyBlocked", "abstain"] as const;
  const data = fields.map((key, i) => ({
    label: ["Eligible", "Mismatch", "Closed", "Verify", "Blocked", "Abstain"][i],
    ...Object.fromEntries(r.strategies.map((s, j) => [`s${j}`, s[key]])),
  }));
  return (
    <Plot
      title="Hospital selection outcomes"
      detail="Cases by exclusive outcome. Resource mismatch takes precedence over closure, verification and blocked routes."
      series={names.map((x, i) => [`s${i}`, x, i + 1])}
      unit="Cases"
      data={data}
    />
  );
}
export function Readiness({ r }: { r: Result }) {
  const p = r.pairs[2];
  const bins = [0, 0, 0, 0, 0, 0];
  const travel = [0, 0, 0];
  for (const row of r.rows) {
    const b = row.choices[2],
      g = row.choices[3];
    if (b.ready == null || g.ready == null || b.travel == null || g.travel == null) continue;
    const d = b.ready - g.ready;
    const i = [d < 0, d === 0, d <= 5, d <= 10, d <= 20, true].findIndex(Boolean);
    bins[i]++;
    if (g.travel > b.travel) travel[Math.sign(d) + 1]++;
  }
  return (
    <>
      <div className="grid gap-4 @5xl:grid-cols-2">
        <Plot
          title="Estimated readiness by paired subset"
          detail="Mean minutes on each baseline’s eligible pairs. Horizontal labels include pair counts."
          series={[
            ["baseline", "Baseline", 1],
            ["golden", "GoldenRoute", 4],
          ]}
          data={r.pairs.map((x, i) => ({
            ...x,
            label: `${["Distance", "Travel", "Eligible"][i]} · ${x.n}`,
            baseline: rounded(x.baseline),
            golden: rounded(x.golden),
          }))}
        />
        <Plot
          title="Readiness advantage distribution"
          detail={`${p.n} pairs vs nearest eligible · Baseline minus GoldenRoute in minutes`}
          unit="Cases"
          series={[["count", "Pairs", 4]]}
          data={bins.map((count, i) => ({ count, label: ["< 0", "Tie", "1–5", "6–10", "11–20", "> 20"][i] }))}
        />
      </div>
      <Plot
        title="Longer journeys by readiness outcome"
        detail={`${p.trades} of ${p.n} pairs had longer travel and earlier readiness. Mean extra travel ${fmt(p.extra)} min · Mean advantage ${fmt(p.gain)} min.`}
        unit="Cases"
        series={[["count", "Longer trips vs nearest eligible", 4]]}
        data={travel.map((count, i) => ({ count, label: ["Later", "Equal", "Earlier"][i] }))}
      />
    </>
  );
}
function rounded(v: number | null) {
  return v == null ? null : Number(v.toFixed(2));
}
export function Conditions({ r, sensitivity = false }: { r: Result; sensitivity?: boolean }) {
  const rows = sensitivity ? r.sensitivity : r.groups;
  return (
    <Plot
      title={sensitivity ? "Realised readiness under uncertainty" : "Estimated readiness by condition"}
      detail="Mean minutes for matched cases only. Hover for values. Missing bars indicate unavailable comparisons."
      data={rows.map((x) => ({
        label: "level" in x ? x.level : x.condition,
        baseline: rounded(x.baseline),
        golden: rounded(x.golden),
      }))}
    />
  );
}
