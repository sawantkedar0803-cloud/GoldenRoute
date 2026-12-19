"use client";
import { useEffect, useMemo, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import { RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { demos, editDraft, newDraft, scenarioSeed } from "@/data/goldenroute/scenario-seed";
import { corridors } from "@/lib/goldenroute/constants";
import type { SimulationSettings } from "@/lib/goldenroute/model";
import { clock } from "@/lib/goldenroute/operations";
import { candidates, ranked } from "@/lib/goldenroute/recommendation";
import { useDraft, useGoldenRoute, useGoldenRouteStore } from "@/stores/goldenroute/provider";

import { type Actions, Check, Choice } from "./controls";
import { Dialogs, type Modal } from "./dialogs";
import { EmergencyForm } from "./emergency-form";
import { Hospitals } from "./hospitals";
import { RouteMap } from "./route-map";

export function AmbulanceConsole() {
  const store = useGoldenRouteStore();
  const [draft, setDraft] = useDraft();
  const query = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    if (query.get("new") !== "1") return;
    const s = store.getState();
    const d = newDraft(0);
    let n = 1;
    while (
      s.emergencies.some(
        (e) => e.id === `E${String(n).padStart(3, "0")}` || e.ambulanceId === `A${String(n).padStart(2, "0")}`,
      )
    )
      n++;
    setDraft({
      ...d,
      request: {
        ...d.request,
        id: `E${String(n).padStart(3, "0")}`,
        ambulanceId: `A${String(n).padStart(2, "0")}`,
        createdAt: s.snapshot.settings.now,
      },
    });
    router.replace("/dashboard/ambulance");
  }, [query, router, setDraft, store]);
  const { id, ambulanceId, pickup } = draft.request;
  const cases = useGoldenRoute((s) => s.emergencies);
  const completed = cases.some((e) => e.id === id && e.status === "completed");
  const saved = useGoldenRoute((s) => s.results[id]);
  const selected = useGoldenRoute((s) => s.destinations[id]);
  const { settings, reservations } = useGoldenRoute((s) => s.snapshot);
  const locked =
    completed || reservations.some((r) => r.emergencyId === id && ["confirmed", "pending"].includes(r.state));
  const result = draft.dirty ? undefined : saved;
  const all = useMemo(() => (result ? candidates(result) : []), [result]);
  const [focus, setFocus] = useState<string>();
  const [modal, show] = useState<Modal>();
  const [pending, ask] = useState<number | null>(null);
  const [connected, setConnected] = useState(true);
  useEffect(() => {
    const sync = () => setConnected(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  function change(patch: Partial<SimulationSettings>) {
    store.getState().updateSettings(patch);
    const next = store.getState().results[id]?.primary;
    if (result && next?.hospitalId !== result.primary?.hospitalId)
      toast(
        next ? `Recommendation changed to ${next.name}. Review destination.` : "No eligible route. Review options.",
      );
  }
  function load(n: number) {
    store.getState().resetSimulation(scenarioSeed(n).snapshot);
    setDraft(newDraft(n));
    setFocus(undefined);
    ask(null);
    show(undefined);
  }
  function requestLoad(n: number) {
    if (
      saved ||
      store.getState().emergencies.length ||
      draft.confirmed ||
      JSON.stringify(draft.request) !== JSON.stringify(newDraft(draft.scenario).request)
    )
      ask(n);
    else load(n);
  }
  const actions: Actions = {
    selected: result ? selected : undefined,
    focused: focus,
    locked,
    focus: setFocus,
    inspect: (h) => {
      setFocus(h);
      show({ type: "inspect", ids: [h] });
    },
    select: (h) => {
      store.getState().selectDestination(id, h);
      setFocus(h);
      toast("Destination selected. Review and send a pre-alert.");
    },
  };
  function compare() {
    if (!result) return;
    const ids = new Set([
      result.primary?.hospitalId,
      result.backups[0]?.hospitalId,
      result.baselines.nearest?.hospitalId,
      ...all.map((c) => c.hospitalId),
    ]);
    show({
      type: "compare",
      ids: Array.from(ids)
        .filter((v): v is string => !!v)
        .slice(0, 3),
    });
  }
  function send() {
    const s = store.getState();
    if (
      !selected ||
      draft.dirty ||
      s.destinations[id] !== selected ||
      !ranked(s.results[id]).some((c) => c.hospitalId === selected)
    )
      return;
    if (s.sendPreAlert(id, selected)) toast.success("Pre-alert sent · Awaiting hospital response");
    else toast.error("Unable to send. Check current availability.");
    show(undefined);
  }
  const scenario = demos.find(([n]) => n === draft.scenario);
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">Ambulance Console</h1>
            <Badge variant="secondary">
              {ambulanceId} · Simulation {clock(settings.now)} IST
            </Badge>
            <Badge variant="outline">{connected ? "Browser online" : "Browser offline"}</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Match emergency requirements with hospital readiness and estimated travel conditions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {cases.length > 1 && (
            <NativeSelect
              value={id}
              aria-label="Active emergency"
              onChange={(ev) => {
                const e = cases.find((item) => item.id === ev.target.value);
                if (e) {
                  setDraft({ scenario: 0, request: e, dirty: false, confirmed: true });
                  setFocus(undefined);
                  show(undefined);
                }
              }}
            >
              {cases.map((e) => (
                <NativeSelectOption key={e.id} value={e.id}>
                  {e.id} · {e.ambulanceId}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
          <NativeSelect aria-label="Load Scenario" value="" onChange={(e) => requestLoad(Number(e.target.value))}>
            <NativeSelectOption value="" disabled>
              Load Scenario
            </NativeSelectOption>
            {demos.map(([n, name]) => (
              <NativeSelectOption key={n} value={n}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button variant="outline" onClick={() => requestLoad(1)}>
            <RotateCcw data-icon="inline-start" />
            Reset demo
          </Button>
        </div>
      </header>
      <div className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
        <div className="min-w-48 flex-1">
          <strong>{scenario?.[1] ?? "Custom demo"} · Fictional case</strong>
          <p className="text-muted-foreground text-xs">
            {(draft.scenario === 6 && !settings.conditions["Sion-Panvel"]) ||
            (draft.scenario === 5 && !settings.closed.includes("Kurla"))
              ? "Compare travel estimates under the selected traffic."
              : (scenario?.[2] ?? "Review the sample demographics and choose resources.")}
          </p>
        </div>
        <div className="w-32">
          <Choice
            label="Traffic"
            options={["normal", "moderate", "peak", "severe", "monsoon"] as const}
            value={settings.traffic}
            change={(traffic) => change({ traffic, conditions: {} })}
          />
        </div>
        <div className="w-48">
          <Choice
            label="Flood closure"
            value={settings.closed.at(0) ?? "None"}
            options={["None", ...corridors] as const}
            change={(v) => change({ closed: v === "None" ? [] : [v] })}
          />
        </div>
        <Check label="Simulate offline" on={settings.offline} change={(offline) => change({ offline })} />
      </div>
      {settings.offline && (
        <p role="status" className="text-sm">
          Hospital feed offline · Cached reports require manual verification. Uncheck Simulate offline to reconnect.
        </p>
      )}
      <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-[minmax(17rem,0.8fr)_minmax(0,1.2fr)] @6xl:grid-cols-[minmax(17rem,26fr)_minmax(0,43fr)_minmax(18rem,31fr)]">
        <EmergencyForm
          key={draft.scenario}
          locked={locked}
          reset={() => requestLoad(0)}
          matched={() => {
            setFocus(undefined);
            toast.success("Hospital evaluation complete");
            requestAnimationFrame(() => document.getElementById("matches")?.scrollIntoView({ block: "start" }));
          }}
        />
        <RouteMap
          {...actions}
          all={all}
          point={pickup}
          pick={(p) => {
            if (!locked) {
              setDraft(editDraft(draft, { locality: "Map pickup", pickup: p }));
              setFocus(undefined);
            }
          }}
        />
        <div className="min-w-0 @3xl:col-span-2 @6xl:col-span-1">
          <Hospitals
            actions={actions}
            stale={!!saved}
            result={result}
            compare={compare}
            send={() => {
              if (selected) show({ type: "send", ids: [selected] });
            }}
          />
        </div>
      </div>
      {modal && result && <Dialogs modal={modal} change={show} actions={actions} result={result} confirm={send} />}
      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) ask(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace simulation?</DialogTitle>
            <DialogDescription>
              Reset the shared demo, including all emergency drafts, alerts, reservations and history. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <Button
            onClick={() => {
              if (pending !== null) load(pending);
            }}
          >
            Replace simulation
          </Button>
          <Button variant="outline" onClick={() => ask(null)}>
            Keep current case
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
