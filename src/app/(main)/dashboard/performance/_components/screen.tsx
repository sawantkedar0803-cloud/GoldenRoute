"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Result } from "@/lib/goldenroute/benchmark/metrics";

import { Export, fmt, Grid, Sensitivity, Stress, useExperiment } from "../../_components/experiment";
import { Cases } from "./cases";
import { Conditions, Outcomes, Plot, Readiness } from "./plots";

const tabs = ["Comparison", "Readiness", "Uncertainty", "Reservations", "Cases", "Methodology"];
function rate(n: number, d: number) {
  return d ? `${n} / ${d} (${fmt((100 * n) / d)}%)` : "N/A";
}
function Results({ r }: { r: Result }) {
  const p = r.pairs[2],
    s = r.strategies[0];
  const metrics = [
    ["Simulated emergencies", s.total, "Independent cases"],
    ["Nearest mismatch", `${fmt((100 * s.mismatch) / s.total)}%`, `${s.mismatch} of ${s.total} cases`],
    ["Mean readiness advantage", `${fmt(p.difference)} min`, `${p.n} pairs vs nearest eligible`],
    ["Local engine mean", `${fmt(r.runtime.mean)} ms`, `P95 · ${fmt(r.runtime.p95)} ms`],
  ];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p>
          Synthetic simulation · Seed {r.config.seed} · {r.config.profile} · {r.version} · {r.executed}
        </p>
        <Export r={r} />
      </div>
      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        {metrics.map(([k, v, h]) => (
          <Card key={k} className="gap-1 py-4">
            <CardHeader className="px-4">
              <CardDescription>{k}</CardDescription>
              <CardTitle className="text-xl tabular-nums">{v}</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground px-4 text-xs">{h}</CardContent>
          </Card>
        ))}
      </div>
      <Tabs className="min-w-0 gap-4" defaultValue={tabs[0]}>
        <TabsList className="grid w-full grid-cols-2 group-data-horizontal/tabs:h-auto @3xl:flex @3xl:w-fit">
          {tabs.map((t) => (
            <TabsTrigger key={t} value={t} className="min-h-8">
              {t}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tabs[0]} className="flex min-w-0 flex-col gap-4">
          <Outcomes r={r} />
          <Card>
            <CardHeader>
              <CardTitle>Strategy comparison</CardTitle>
              <CardDescription>
                Rates use all cases unless marked selected. Flags may overlap. Travel includes valid routes. Readiness
                uses only eligible reachable choices. Times in minutes.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex min-w-0 flex-col gap-4">
              <Grid
                columns="Method|Eligible|Mismatch|Verify|Blocked|Abstain|Mismatch / selected"
                rows={r.strategies.map((x) => [
                  x.method,
                  x.method,
                  ...[x.eligible, x.mismatch, x.verify, x.blocked, x.abstain].map((n) => rate(n, x.total)),
                  rate(x.mismatch, x.total - x.abstain),
                ])}
              />
              <Grid
                columns="Method|Travel n|Mean travel|Median travel|Ready n|Mean ready|Median ready|P90 ready"
                rows={r.strategies.map((x) => [
                  x.method,
                  x.method,
                  x.travelN,
                  fmt(x.travel),
                  fmt(x.medianTravel),
                  x.eligible,
                  fmt(x.ready),
                  fmt(x.median),
                  fmt(x.p90),
                ])}
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value={tabs[1]} className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Paired readiness differences</CardTitle>
              <CardDescription>
                Baseline minus GoldenRoute in minutes. The engine minimises estimated readiness by design. Positive
                values favour GoldenRoute.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Grid
                columns="Baseline|Pairs|Wins|Ties|Losses|Mean Δ|Median Δ|Relative %|Longer trips with gain|Extra min|Gain min"
                rows={r.pairs.map((x) => [
                  x.method,
                  x.method,
                  x.n,
                  x.wins,
                  x.ties,
                  x.losses,
                  fmt(x.difference),
                  fmt(x.median),
                  fmt(x.percent),
                  x.trades,
                  fmt(x.extra),
                  fmt(x.gain),
                ])}
              />
            </CardContent>
          </Card>
          <Readiness r={r} />
          <Conditions r={r} />
          <Grid
            columns="Condition|Total|Pairs|Mean Δ min|Wins|Ties|Losses"
            rows={r.groups.map((x) => [
              x.condition,
              x.condition,
              x.total,
              x.n,
              fmt(x.difference),
              x.wins,
              x.ties,
              x.losses,
            ])}
          />
        </TabsContent>
        <TabsContent className="flex min-w-0 flex-col gap-4" value={tabs[2]}>
          <Conditions r={r} sensitivity />
          <Card>
            <CardContent className="flex min-w-0 flex-col gap-3">
              <Sensitivity r={r} />
              <p className="text-sm">
                Resource loss among original eligible choices · Baseline {rate(r.sensitivity[6].baseLoss, p.n)} ·
                GoldenRoute {rate(r.sensitivity[6].resourceLoss, p.n)}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value={tabs[3]} className="flex min-w-0 flex-col gap-4">
          <Plot
            title="ICU reservation attempts"
            detail="First-in, first-out · One bed requested per ambulance. Reverse processing shown below."
            unit="Units"
            series={[
              ["requests", "Requested", 1],
              ["beds", "Capacity", 2],
              ["success", "Reserved", 3],
              ["blocked", "Blocked", 4],
            ]}
            data={r.stress.filter((x) => x.order === "FIFO").map((x) => ({ ...x, label: `${x.requests} requests` }))}
          />
          <Card>
            <CardContent className="flex min-w-0 flex-col gap-4">
              <Stress rows={r.stress} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value={tabs[4]}>
          <Card>
            <CardContent className="flex min-w-0 flex-col gap-3 text-sm">
              <Cases r={r} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value={tabs[5]}>
          <Card>
            <CardHeader>
              <CardTitle>How to interpret this experiment</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p>
                Each synthetic case shares the same reported network across four methods. The first two choose by
                distance or reachable travel alone. Nearest eligible minimises travel after filtering. GoldenRoute
                minimises the maximum of travel, preparation and mobilisation.
              </p>
              <p>
                Only matched eligible choices enter paired results. Relative advantage divides the summed differences by
                summed baseline readiness. Abstentions have no assigned time. Filtering explains zero mismatches by
                design.
              </p>
              <p>
                Uniform errors are applied after choices are frozen. Regret measures extra minutes over the best
                surviving site in hindsight. These simulations do not measure clinical outcomes or actual Mumbai
                performance.
              </p>
              <p>
                Local engine only · 10 warmups · Total {fmt(r.runtime.total)} ms · Median {fmt(r.runtime.median)} ms ·
                No external routing or rendering.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
export function Screen() {
  const r = useExperiment((s) => s.result);
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Performance Analytics</h1>
          <p className="text-muted-foreground text-sm">
            Compare hospital selection strategies using reproducible synthetic emergency simulations.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/simulation">{r ? "Simulation Lab" : "Run Benchmark"}</Link>
        </Button>
      </header>
      {r ? (
        <Results r={r} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No completed experiment</CardTitle>
            <CardDescription>
              Open Benchmark Experiment in Simulation Lab and run a sample to populate these charts. Results last until
              reload.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
