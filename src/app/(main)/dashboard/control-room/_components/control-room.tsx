"use client";
import { useState } from "react";

import dynamic from "next/dynamic";

import { Pause, Play, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { newDraft } from "@/data/goldenroute/scenario-seed";
import { corridors, minute, policy } from "@/lib/goldenroute/constants";
import { type Network, network, severity } from "@/lib/goldenroute/network";
import { clock, human } from "@/lib/goldenroute/operations";
import { loadNetworkDemo } from "@/stores/goldenroute/network-demo";
import { useDraft, useGoldenRoute, useGoldenRouteStore } from "@/stores/goldenroute/provider";

import { NetworkMetrics } from "../../_components/network-metrics";
import { Details, Monitor } from "./monitor";

const NetworkMap = dynamic(() => import("./network-map"), {
  ssr: false,
  loading: () => <p role="status">Loading Mumbai network…</p>,
});
export type Panel = { n: Network; focus: string; review: (id: string) => void };
function Controls() {
  const store = useGoldenRouteStore();
  const [, draft] = useDraft();
  const {
    running,
    setRunning,
    snapshot: { settings: s },
    updateSettings,
    resetSimulation,
  } = useGoldenRoute((x) => x);
  const [ask, confirm] = useState("");
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Emergency Control Room</h1>
          <p className="text-muted-foreground text-sm">
            Monitor ambulance activity, hospital readiness and emergency coordination across Mumbai.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => confirm("Load Network Demo")}>
            Load Network Demo
          </Button>
          <Button variant="outline" size="sm" onClick={() => confirm("Reset Demo")}>
            <RotateCcw />
            Reset Demo
          </Button>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium tabular-nums">
          Simulation · {clock(s.now)} IST · {running ? "Running" : "Paused"}
        </span>
        <Button size="sm" variant="outline" onClick={() => setRunning(!running)}>
          {running ? <Pause /> : <Play />}
          {running ? "Pause" : "Resume"}
        </Button>
        {[1, 5].map((m) => (
          <Button key={m} size="sm" variant="outline" onClick={() => updateSettings({ now: s.now + m * minute })}>
            +{m} min
          </Button>
        ))}
        <NativeSelect
          aria-label="Traffic"
          value={s.traffic}
          onChange={(e) => updateSettings({ traffic: e.target.value as typeof s.traffic, conditions: {} })}
        >
          {Object.keys(policy.traffic).map((t) => (
            <NativeSelectOption key={t} value={t}>
              {human(t)} traffic
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Flood closure"
          value={s.closed[0] ?? ""}
          onChange={(e) => updateSettings({ closed: corridors.filter((c) => c === e.target.value) })}
        >
          <NativeSelectOption value="">No closure</NativeSelectOption>
          {corridors.map((c) => (
            <NativeSelectOption key={c} value={c}>
              Flood · {c}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={s.offline}
          onClick={() => updateSettings({ offline: !s.offline })}
        >
          {s.offline ? "Restore feed" : "Interrupt feed"}
        </Button>
      </div>
      <Dialog open={!!ask} onOpenChange={() => confirm("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ask}</DialogTitle>
            <DialogDescription>
              Replace all local cases, drafts, resource changes and history?{" "}
              {ask === "Load Network Demo"
                ? "Replay eight fictional cases including prior hospital decisions and one handover."
                : "Return to the initial paused network."}
            </DialogDescription>
          </DialogHeader>
          <Button
            onClick={() => {
              if (ask === "Reset Demo") {
                resetSimulation();
                draft(newDraft());
              } else {
                loadNetworkDemo(store);
                draft({ request: store.getState().emergencies[0], dirty: false, confirmed: true, scenario: 0 });
              }
              confirm("");
            }}
          >
            Confirm
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
function Alerts({ n, review }: Panel) {
  const { acknowledge, tracking } = useGoldenRoute((x) => x);
  const [level, filter] = useState("All");
  const list = n.alerts.filter((a) => level === "All" || a.severity === level);
  return (
    <Card className="min-w-0 gap-3 py-4">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4">
        <CardTitle>Operational alerts · {n.alerts.length} open</CardTitle>
        <NativeSelect aria-label="Alert severity" value={level} onChange={(e) => filter(e.target.value)}>
          {["All", ...severity, "Resolved"].map((t) => (
            <NativeSelectOption key={t}>{t}</NativeSelectOption>
          ))}
        </NativeSelect>
      </CardHeader>
      <CardContent className="h-[430px] overflow-y-auto px-4 text-sm @5xl:h-[502px]">
        {level === "Resolved" ? (
          <>
            <p>Resolved conditions</p>
            {Object.entries(tracking).map(
              ([id, t]) =>
                t.resolved != null && (
                  <p key={id} className="border-b py-2">
                    {id.split(":").filter(Boolean).join(" · ")} · {clock(t.resolved)}
                  </p>
                ),
            )}
          </>
        ) : null}
        {level !== "Resolved" && !list.length && <p>No matching alerts</p>}
        {level !== "Resolved" &&
          list.map((a) => (
            <article className="flex flex-col gap-1.5 border-b py-3 first:pt-0" key={a.id}>
              <div className="text-muted-foreground flex flex-wrap gap-1 text-xs">
                <strong className={a.severity === "Critical" ? "text-destructive" : "text-foreground"}>
                  {a.severity}
                </strong>{" "}
                · {a.emergencyId} {a.reservationId} · {clock(a.at)} ({Math.floor((n.settings.now - a.at) / minute)} min
                ago)
              </div>
              <strong>{a.type}</strong>
              <p>{a.message}</p>
              <p className="text-muted-foreground text-xs">{a.action}</p>
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    review(
                      a.type === "Verification required"
                        ? (a.hospitalId ?? "")
                        : (a.emergencyId ?? a.hospitalId ?? "network"),
                    )
                  }
                >
                  Review
                </Button>
                <Button size="sm" variant="ghost" disabled={a.ack != null} onClick={() => acknowledge(a.id)}>
                  {a.ack != null ? `Acknowledged ${clock(a.ack)}` : "Acknowledge"}
                </Button>
              </div>
            </article>
          ))}
      </CardContent>
    </Card>
  );
}
export function ControlRoom() {
  const state = useGoldenRoute((s) => s);
  const n = network(state);
  const [focus, select] = useState("");
  const [open, show] = useState(false);
  const panel = {
    n,
    focus,
    review: (id: string) => {
      select(id);
      show(true);
    },
  };
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <Controls />
      <NetworkMetrics stats={n.stats} />
      <div className="grid min-w-0 gap-4 @5xl:grid-cols-[minmax(0,2fr)_minmax(310px,1fr)]">
        <NetworkMap {...panel} />
        <Alerts {...panel} />
      </div>
      <Monitor {...panel} />
      <Dialog open={open} onOpenChange={show}>
        <Details {...panel} />
      </Dialog>
    </div>
  );
}
