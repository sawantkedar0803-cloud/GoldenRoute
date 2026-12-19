"use client";
import { useEffect, useRef, useState } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { conditions, defaults, sizes } from "@/lib/goldenroute/benchmark/generator";
import { run } from "@/lib/goldenroute/benchmark/metrics";
import { stressSuite } from "@/lib/goldenroute/benchmark/stress";

import { Export, Sensitivity, Stress, useExperiment } from "../../_components/experiment";
import { Library } from "./library";

const tabs = ["Scenario Library", "Benchmark Experiment", "Uncertainty Analysis", "Reservation Stress Test"];
export function Screen() {
  const [count, size] = useState(defaults.count);
  const [seed, change] = useState(String(defaults.seed));
  const [profile, choose] = useState(defaults.profile);
  const [done, progress] = useState<number | null>(null);
  const [status, message] = useState("");
  const token = useRef(0);
  const r = useExperiment((s) => s.result);
  const [stress, test] = useState<ReturnType<typeof stressSuite>>();
  useEffect(
    () => () => {
      token.current++;
    },
    [],
  );
  async function start() {
    const id = ++token.current;
    progress(0);
    message("");
    try {
      const result = await run({ seed: seed.trim() ? Number(seed) : Number.NaN, count, profile }, async (n) => {
        progress(n);
        await new Promise((resolve) => setTimeout(resolve, 1));
        if (id !== token.current) throw Error("Cancelled");
      });
      if (id === token.current) useExperiment.setState({ result });
    } catch (e) {
      if (id === token.current) message(String(e));
    } finally {
      if (id === token.current) progress(null);
    }
  }
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Simulation Lab</h1>
        <p className="text-muted-foreground text-sm">
          Explore emergency scenarios and evaluate hospital selection under controlled conditions.
        </p>
      </header>
      <Tabs defaultValue={tabs[0]} className="min-w-0 gap-4">
        <TabsList className="grid w-full grid-cols-2 group-data-horizontal/tabs:h-auto @3xl:flex @3xl:w-fit">
          {tabs.map((t) => (
            <TabsTrigger className="min-h-8 whitespace-normal" key={t} value={t}>
              {t}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tabs[0]}>
          <Library />
        </TabsContent>
        {tabs.slice(1, 3).map((t) => (
          <TabsContent className="flex min-w-0 flex-col gap-4" key={t} value={t}>
            <Card>
              <CardHeader>
                <CardTitle>{t}</CardTitle>
                <CardDescription>
                  Independent synthetic cases · 20 Mumbai sites · Four strategies · Seven uncertainty settings
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <fieldset disabled={done !== null} className="grid gap-4 @xl:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="size">Number of cases</FieldLabel>
                    <NativeSelect id="size" value={count} onChange={(e) => size(Number(e.target.value))}>
                      {sizes.map((n) => (
                        <NativeSelectOption key={n}>{n}</NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="seed">Random seed</FieldLabel>
                    <Input id="seed" type="number" value={seed} onChange={(e) => change(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="profile">Scenario profile</FieldLabel>
                    <NativeSelect id="profile" value={profile} onChange={(e) => choose(e.target.value)}>
                      {["Balanced", ...conditions].map((n) => (
                        <NativeSelectOption key={n}>{n}</NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                </fieldset>
                <p className="text-muted-foreground text-sm">
                  Balanced rotates through {conditions.join(", ")}. Travel uses local estimates. Decisions are frozen
                  before uncertainty is applied. This experiment leaves your coordination session intact.
                </p>
                <div className="flex flex-wrap gap-2">
                  {done === null ? (
                    <>
                      <Button onClick={start}>Run Benchmark</Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          size(defaults.count);
                          change(String(defaults.seed));
                          choose(defaults.profile);
                          message("");
                        }}
                      >
                        Reset configuration
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        onClick={() => {
                          token.current++;
                          progress(null);
                          message("Cancelled. Previous results retained.");
                        }}
                      >
                        Cancel
                      </Button>
                      <span role="status">
                        {done} / {count}
                      </span>
                    </>
                  )}
                </div>
                {status && <p role="alert">{status}</p>}
              </CardContent>
            </Card>
            {r && (
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>
                    Last completed · {r.rows.length} cases · Seed {r.config.seed}
                  </CardTitle>
                  <CardDescription>
                    {r.config.profile} · {r.version} · {r.executed} · Results stay available during dashboard navigation
                    until reload.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex min-w-0 flex-col gap-4">
                  <div className="flex flex-wrap gap-2">
                    <Button asChild>
                      <Link href="/dashboard/performance">View Results</Link>
                    </Button>
                    <Export r={r} />
                  </div>
                  {t === tabs[2] ? (
                    <Sensitivity r={r} />
                  ) : (
                    <p>
                      {r.pairs[2].n} comparable pairs against nearest eligible · {r.pairs[2].wins} earlier ·{" "}
                      {r.pairs[2].ties} equal · {r.pairs[2].losses} later
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        ))}
        <TabsContent value={tabs[3]}>
          <Card>
            <CardHeader>
              <CardTitle>Local reservation conflict simulation</CardTitle>
              <CardDescription>
                All requests are pending before sequential confirmation attempts in both orders. This exercise does not
                test distributed transactions.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex min-w-0 flex-col items-start gap-4">
              <Button onClick={() => test(stressSuite())}>Run stress test</Button>
              {(stress || r) && <Stress rows={stress ?? r?.stress ?? []} />}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
