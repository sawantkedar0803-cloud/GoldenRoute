"use client";
import { useState } from "react";

import Link from "next/link";

import { Bed, BookmarkCheck, Inbox, RefreshCw, ShieldCheck, Wind } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { newDraft } from "@/data/goldenroute/scenario-seed";
import { minute } from "@/lib/goldenroute/constants";
import { effectiveCapacity } from "@/lib/goldenroute/eligibility";
import { contextId } from "@/lib/goldenroute/network";
import { clock, duration, matches, requests } from "@/lib/goldenroute/operations";
import { freshness } from "@/lib/goldenroute/readiness";
import { ranked } from "@/lib/goldenroute/recommendation";
import { loadConflict } from "@/stores/goldenroute/conflict";
import { useDraft, useGoldenRoute, useGoldenRouteStore } from "@/stores/goldenroute/provider";

import { History, Queue } from "./queue";
import { ResourceManager } from "./resources";
import { Review } from "./review";

const messages: Record<string, string> = {
  verify: "Review this full report before confirming. Unknown values remain unknown.",
  advance: "Requests and reservations may expire. Resource reports will age.",
};
const tabs = ["Incoming Requests", "Resource Management", "Reservations", "Activity History"];
export function HospitalDashboard() {
  const store = useGoldenRouteStore();
  const [, setDraft] = useDraft();
  const s = useGoldenRoute((v) => v.snapshot);
  const results = useGoldenRoute((v) => v.results);
  const [hospital, choose] = useState(
    () =>
      contextId(
        s.hospitals.map((x) => x.id),
        new URLSearchParams(window.location.search).get("hospital"),
      ) ??
      s.reservations.find((r) => r.state === "pending")?.hospitalId ??
      s.reservations.find((r) => r.state === "confirmed")?.hospitalId ??
      s.hospitals.find((h) => h.id === "H007")?.id ??
      s.hospitals[0]?.id,
  );
  const [tab, go] = useState(tabs[0]);
  const [dirty, mark] = useState(false);
  const [query, search] = useState("");
  const [review, open] = useState("");
  const [dialog, ask] = useState("");
  const running = useGoldenRoute((v) => v.running);
  const run = store.getState().setRunning;
  const requested = useGoldenRoute(
    (v) =>
      v.history.findLast(
        (item) =>
          item.hospitalId === hospital && ["Verification requested", "Availability verified"].includes(item.event),
      )?.event === "Verification requested",
  );
  const h = s.hospitals.find((item) => item.id === hospital);
  const now = s.settings.now;
  function reset(conflict: boolean) {
    const a = store.getState();
    if (conflict) {
      loadConflict(store);
      const request = store.getState().emergencies[1];
      setDraft({ request, dirty: false, confirmed: true, scenario: 0 });
      choose("H005");
    } else {
      a.resetSimulation();
      setDraft(newDraft());
      choose("H007");
    }
    mark(false);
    search("");
    open("");
    go(tabs[0]);
    run(false);
    ask("");
  }
  if (!h) return <Button onClick={() => choose(s.hospitals[0]?.id)}>Select hospital</Button>;
  const records = requests(s, h.id);
  const pending = records.filter((r) => r.state === "pending");
  const active = records.filter((r) => r.state === "confirmed");
  const soon = active
    .filter((r) => r.arrivedAt == null)
    .sort((a, b) => a.expiresAt - b.expiresAt)
    .at(0);
  const free = effectiveCapacity(h, s);
  const report = freshness(h, s.settings);
  const conflicts = active.filter(
    (r) => !results[r.emergencyId] || !ranked(results[r.emergencyId]).some((c) => c.hospitalId === h.id),
  );
  const metrics = [
    { title: "Pending requests", icon: Inbox, value: pending.length, detail: "Awaiting review" },
    ...(["icu", "ventilator"] as const).map((k) => ({
      title: k === "icu" ? "Available ICU beds" : "Available ventilators",
      icon: k === "icu" ? Bed : Wind,
      value: free[k] ?? "Unknown",
      detail: `${h.capacity[k].total} total · ${active.reduce((sum, r) => sum + (r.resources[k] ?? 0), 0)} reserved`,
    })),
    {
      title: "Active reservations",
      icon: BookmarkCheck,
      value: active.length,
      detail: soon ? `Next expiry in ${duration(soon.expiresAt - now)}` : "No upcoming expiry",
    },
  ];
  const list = s.hospitals.filter((site) => matches(query, site.name, site.locality, site.id));
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">Hospital Dashboard</h1>
            <Badge variant="secondary">Local simulation</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage hospital readiness, incoming emergencies and resource reservations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={dirty} onClick={() => ask("conflict")}>
            Load ICU Conflict Demo
          </Button>
          <Button variant="outline" onClick={() => ask("reset")}>
            <RefreshCw data-icon="inline-start" />
            Reset Demo
          </Button>
        </div>
      </header>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{h.name}</h2>
                <Badge variant="outline">
                  {h.id} · {h.locality}
                </Badge>
                <Badge variant="secondary">
                  {
                    {
                      FRESH: "Fresh report",
                      VERIFIED: "Verified",
                      STALE: "Stale report",
                      VERIFY: "Verify report",
                      UNKNOWN: "Unknown",
                    }[report.status]
                  }
                </Badge>
              </div>
              <p className="text-muted-foreground text-sm">
                {h.open ? "Emergency department open" : "Department closed"} ·{" "}
                {h.suspended ? "Intake suspended" : "Intake open"} ·{" "}
                {h.connected ? "Feed connected" : "Feed disconnected"} ·{" "}
                {
                  { demoAPI: "Simulated API", manual: "Manual report", phone: "Phone verification", none: "No feed" }[
                    h.source
                  ]
                }
              </p>
            </div>
            <div className="flex min-w-0 flex-wrap gap-2">
              <Input
                type="search"
                className="w-48"
                aria-label="Search hospitals"
                placeholder="Name, ID or locality"
                disabled={dirty}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <NativeSelect
                className="max-w-full"
                aria-label="Selected hospital"
                disabled={dirty}
                value={list.includes(h) ? h.id : ""}
                onChange={(e) => {
                  choose(e.target.value);
                  search("");
                  go(tabs[0]);
                }}
              >
                <NativeSelectOption disabled value="">
                  {list.length ? "Choose hospital" : "No matches"}
                </NativeSelectOption>
                {list.map((site) => (
                  <NativeSelectOption key={site.id} value={site.id}>
                    {site.id} · {site.name} · {site.locality} (
                    {requests(s, site.id).filter((r) => r.state === "pending").length})
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
            <p>
              Updated {h.updatedAt != null ? clock(h.updatedAt) : "unknown"} ·{" "}
              {report.age != null ? `${Math.floor(report.age)} min ago` : "Check report"} · Verified{" "}
              {h.confirmedAt != null ? clock(h.confirmedAt) : "—"}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={dirty || s.settings.offline} onClick={() => ask("verify")}>
                <ShieldCheck data-icon="inline-start" />
                Verify Availability
              </Button>
              <Button onClick={() => go(tabs[1])}>Update Resources</Button>
            </div>
          </div>
          {dirty && (
            <p role="status" className="text-sm">
              Unsaved changes · Save or cancel before switching hospitals or tabs.
            </p>
          )}
          {s.settings.offline && (
            <p role="alert">
              Feed offline.{" "}
              <Button variant="outline" onClick={() => store.getState().updateSettings({ offline: false })}>
                Reconnect simulation
              </Button>
            </p>
          )}
          {conflicts.length > 0 && (
            <p role="alert" className="text-destructive text-sm">
              Review active commitments · {conflicts.map((r) => r.emergencyId).join(", ")}. Resolve availability or
              release the hold explicitly.
            </p>
          )}
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.title} size="sm">
            <CardHeader>
              <CardDescription className="flex flex-wrap items-center justify-between gap-1">
                {m.title}
                <m.icon className="size-4" />
              </CardDescription>
              <CardTitle>
                <span className="text-2xl font-semibold tabular-nums">{m.value}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground text-xs">{m.detail}</CardContent>
          </Card>
        ))}
      </div>
      <Tabs value={tab} onValueChange={go} className="min-w-0 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="grid w-full max-w-full grid-cols-2 group-data-horizontal/tabs:h-auto @2xl:flex @2xl:w-fit">
            {tabs.map((name) => (
              <TabsTrigger
                className="min-h-8 whitespace-normal"
                key={name}
                disabled={dirty && name !== tab}
                value={name}
              >
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {requested && <span role="status">Dispatcher requested verification</span>}
            <span className="tabular-nums">Demo · {clock(now)} IST</span>
            <Button variant="outline" size="sm" onClick={() => run(!running)}>
              {running ? "Pause" : "Run clock"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => store.getState().expireReservations(now + minute)}>
              +1 min
            </Button>
            <Button size="sm" variant="outline" onClick={() => ask("advance")}>
              +15 min
            </Button>
          </div>
        </div>
        {soon && soon.expiresAt - now <= 3 * minute && (
          <p role="alert">
            Reservation {soon.id} expires soon · {duration(soon.expiresAt - now)} remaining
          </p>
        )}
        <TabsContent value={tabs[0]}>
          <Queue key={h.id} hospital={h} open={open} />
        </TabsContent>
        <TabsContent value={tabs[1]}>
          <ResourceManager key={h.id} hospital={h} mark={mark} />
        </TabsContent>
        <TabsContent value={tabs[2]}>
          <Queue key={h.id} hospital={h} open={open} reservations />
        </TabsContent>
        <TabsContent value={tabs[3]}>
          <History hospitalId={h.id} />
        </TabsContent>
      </Tabs>
      <p className="text-muted-foreground text-xs">
        Fictional hospital selector · Single-tab demonstration · Reservation duration is a simulated policy.{" "}
        <Link className="underline" href="/dashboard/ambulance">
          Open Ambulance Console
        </Link>
      </p>
      {review && (
        <Review
          hospital={h}
          id={review}
          close={() => open("")}
          resources={() => {
            open("");
            go(tabs[1]);
          }}
        />
      )}
      <Dialog
        open={!!dialog}
        onOpenChange={(v) => {
          if (!v) ask("");
        }}
      >
        <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {
                (
                  {
                    verify: "Verify Availability",
                    conflict: "Load ICU Conflict Demo",
                    reset: "Reset Demo",
                    advance: "Advance 15 minutes",
                  } as Record<string, string>
                )[dialog]
              }
            </DialogTitle>
            <DialogDescription>
              {messages[dialog] ?? "Replace all local emergencies, reservations, unsaved edits and activity history?"}
            </DialogDescription>
          </DialogHeader>
          {dialog === "verify" && <ResourceManager hospital={h} readOnly mark={mark} />}
          {dialog === "conflict" && (
            <p>Carewell Medical · Two simulated requests for one ICU bed. Both start pending.</p>
          )}
          <Button
            onClick={() => {
              if (dialog === "verify") {
                store.getState().verifyAvailability(h.id);
                toast.success("Report verified");
              } else if (dialog === "advance") store.getState().expireReservations(now + 15 * minute);
              else reset(dialog === "conflict");
              ask("");
            }}
          >
            Confirm
          </Button>
          <Button variant="outline" onClick={() => ask("")}>
            Cancel
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
