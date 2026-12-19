import { type ReactNode, useState } from "react";

import Link from "next/link";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resources } from "@/lib/goldenroute/model";
import { type Case, quantity, type Site, timeline } from "@/lib/goldenroute/network";
import { clock, human, labels, matches, needs, status } from "@/lib/goldenroute/operations";
import { useDraft, useGoldenRoute } from "@/stores/goldenroute/provider";

import type { Panel } from "./control-room";

const tabs = [
  "Active Emergencies",
  "Ambulance Network",
  "Hospital Network",
  "Resource Availability",
  "Activity Timeline",
];
function Grid({ fields, rows }: { fields: string; rows: [string, ...ReactNode[]][] }) {
  const headers = fields.split("|");
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {headers.map((t) => (
            <TableHead key={t}>{t}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length ? (
          rows.map(([id, ...cells]) => (
            <TableRow key={id}>
              {cells.map((v, i) => (
                <TableCell key={headers[i]}>{v ?? "—"}</TableCell>
              ))}
            </TableRow>
          ))
        ) : (
          <TableRow>
            <TableCell colSpan={headers.length}>No matching records</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
function activity(s: Site) {
  if (s.h.suspended) return "Suspended";
  return s.h.open ? "Open" : "Closed";
}
function eta(c: Case) {
  return c.arrival != null && c.working && c.state !== "Rejected" && c.state !== "Arrived" ? clock(c.arrival) : "—";
}
function History({ query = "", id = "" }: { query?: string; id?: string }) {
  const events = useGoldenRoute((s) => s.history);
  const cases = useGoldenRoute((s) => s.emergencies);
  const rows = timeline(events).filter(
    (e) =>
      (!id || id === e.hospitalId || id === e.emergencyId) &&
      matches(query, e.hospitalId ?? "", e.emergencyId ?? "", e.event),
  );
  return (
    <div className="max-h-80 overflow-auto text-sm">
      {!rows.length && "No matching events"}
      {rows.map((e, i) => (
        <div
          className="border-b py-2"
          key={[e.at, e.event, e.reservationId, e.emergencyId, e.hospitalId, rows.length - i].join("/")}
        >
          <span className="text-muted-foreground">
            {[
              clock(e.at),
              e.emergencyId,
              cases.find((c) => c.id === e.emergencyId)?.ambulanceId,
              e.hospitalId,
              e.reservationId,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>{" "}
          — {e.event}
        </div>
      ))}
    </div>
  );
}
function Resources({ sites }: { sites: Site[] }) {
  return (
    <Grid
      fields="Resource|Total|Free reported|Reserved|Occupied here|Unknown sites"
      rows={resources.map((k) => [
        k,
        labels[k],
        sites.reduce((v, x) => v + x.h.capacity[k].total, 0),
        sites.reduce((v, x) => v + (x.free[k] ?? 0), 0),
        sites.reduce((v, x) => v + quantity(x.holds, k), 0),
        sites.reduce((v, x) => v + quantity(x.occupied, k), 0),
        sites.filter((x) => x.free[k] == null).length,
      ])}
    />
  );
}
export function Monitor({ n, review }: Panel) {
  const [tab, go] = useState(tabs[0]);
  const [q, search] = useState("");
  const [filter, set] = useState("All");
  const s = n.stats;
  const options =
    {
      [tabs[0]]: [
        "Awaiting response",
        "Accepted",
        "Rejected",
        "Resource conflicts",
        "Manual coordination",
        "Completed",
      ],
      [tabs[2]]: ["Current", "Verification required", "No ICU", "Suspended", "Pending", "Reserved", "Most ICU"],
    }[tab] ?? [];
  const link = (id: string, name = id) => (
    <Button variant="link" className="px-0" onClick={() => review(id)}>
      {name}
    </Button>
  );
  function caseFilter(c: Case) {
    if (filter === "All") return c.working;
    if (filter === "Resource conflicts")
      return n.alerts.some((a) => a.type === "Reservation conflict" && a.emergencyId === c.e.id);
    if (filter === "Manual coordination") return c.working && !c.result?.primary;
    return c.state === filter;
  }
  const cases = n.cases.filter(
    (c) => matches(q, c.e.id, c.e.ambulanceId, c.e.category, c.e.locality, c.hospital?.name ?? "") && caseFilter(c),
  );
  const sites = n.sites.filter(
    (x) =>
      matches(q, x.h.id, x.h.name, x.h.locality) &&
      ({
        Current: x.current,
        "Verification required": !x.current,
        "No ICU": x.free.icu === 0,
        Suspended: x.h.suspended,
        Pending: x.pending.length,
        Reserved: x.holds.length,
      }[filter] ??
        true),
  );
  if (filter === "Most ICU") sites.sort((a, b) => (b.free.icu ?? 0) - (a.free.icu ?? 0));
  return (
    <Tabs
      value={tab}
      onValueChange={(t) => {
        go(t);
        search("");
        set("All");
      }}
      className="min-w-0 gap-3"
    >
      <TabsList className="grid w-full grid-cols-2 group-data-horizontal/tabs:h-auto @4xl:flex @4xl:w-full">
        {tabs.map((t) => (
          <TabsTrigger className="min-h-8 whitespace-normal" key={t} value={t}>
            {t}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="bg-card text-card-foreground min-w-0 rounded-xl border p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          {tab !== tabs[3] && (
            <Input
              className="max-w-xs"
              placeholder={`Search ${tab}`}
              aria-label={`Search ${tab}`}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {!!options.length && (
            <NativeSelect aria-label="Filter records" value={filter} onChange={(e) => set(e.target.value)}>
              {["All", ...options].map((t) => (
                <NativeSelectOption key={t}>{t}</NativeSelectOption>
              ))}
            </NativeSelect>
          )}
          <span className="text-muted-foreground">
            {s.pending} pending · {s.accepted} accepted · {s.rejected} declined · {s.holds} reservations · {s.expiring}{" "}
            expiring · Mean eligible trip {s.average == null ? "—" : `${s.average} min`}
          </span>
        </div>
        <TabsContent value={tabs[0]}>
          <Grid
            fields="Case|Crew|Emergency|Pickup|Priority|Destination / last site|Est. arrival|Pre-alert|Reservation|Coordination"
            rows={cases.map((c) => [
              c.e.id,
              link(c.e.id),
              c.e.ambulanceId,
              c.e.category,
              c.e.locality,
              c.e.priority,
              c.hospital?.name,
              eta(c),
              c.last && status(c.last),
              c.last?.state,
              n.attention.has(c.e.id) ? `Review · ${c.state}` : c.state,
            ])}
          />
        </TabsContent>
        <TabsContent value={tabs[1]}>
          <Grid
            fields="Crew|Assignment|Pickup|Priority|Destination|State|Est. arrival|Alerts"
            rows={n.fleet
              .filter((a) => matches(q, a))
              .map((a) => {
                const c = n.live.find((x) => x.e.ambulanceId === a);
                return [
                  a,
                  a,
                  c ? link(c.e.id) : "Available",
                  c?.e.locality,
                  c?.e.priority,
                  c?.hospital?.name,
                  c?.state,
                  c && eta(c),
                  n.alerts
                    .filter((i) => c && i.emergencyId === c.e.id)
                    .map((i) => i.type)
                    .join(", "),
                ];
              })}
          />
        </TabsContent>
        <TabsContent value={tabs[2]}>
          <Grid
            fields="Hospital|Locality|ICU|Ventilators|Emergency beds|Reservations|Pending|Report|Updated|Intake"
            rows={sites.map((x) => [
              x.h.id,
              link(x.h.id, x.h.name),
              x.h.locality,
              x.free.icu,
              x.free.ventilator,
              x.free.emergencyBed,
              x.holds.length,
              x.pending.length,
              x.report.status,
              x.h.updatedAt != null ? clock(x.h.updatedAt) : null,
              activity(x),
            ])}
          />
        </TabsContent>
        <TabsContent value={tabs[3]}>
          <p className="text-muted-foreground text-sm">
            Last reports include stale and suspended sites. Local handovers count as occupied until restored.
          </p>
          <Resources sites={n.sites} />
        </TabsContent>
        <TabsContent value={tabs[4]}>
          <History query={q} />
        </TabsContent>
      </div>
    </Tabs>
  );
}
export function Details({ n, focus, review }: Panel) {
  const [, draft] = useDraft();
  const verify = useGoldenRoute((x) => x.requestVerification);
  const c = n.cases.find((x) => x.e.id === focus);
  const site = n.sites.find((x) => x.h.id === focus);
  const h = site?.h;
  const id = h?.id ?? c?.hospital?.id;
  const facilityTitle = h ? `${h.name} · ${h.id}` : "Network review";
  const summary = h ? `${h.locality} · ${h.corridor}` : "Verify affected sites directly with hospital staff.";
  const alerts = n.alerts.filter((i) => i.hospitalId === focus || i.emergencyId === focus);
  return (
    <DialogContent className="max-h-[88dvh] min-w-0 overflow-y-auto text-sm sm:max-w-2xl [&>*]:min-w-0">
      <DialogHeader>
        <DialogTitle>{c ? `${c.e.id} · ${c.e.ambulanceId} · ${c.state}` : facilityTitle}</DialogTitle>
        <DialogDescription>
          {c ? [c.e.category, c.e.priority, c.e.locality, needs(c.e)].join(" · ") : summary}
        </DialogDescription>
      </DialogHeader>
      {alerts.map((a) => (
        <p className="border-l-2 pl-3" key={a.id}>
          <strong>{a.type}</strong> · {a.message}
        </p>
      ))}
      <div className="flex flex-wrap gap-2">
        {c && (
          <Button asChild>
            <Link
              href="/dashboard/ambulance"
              onClick={() => draft({ request: c.e, dirty: false, confirmed: true, scenario: 0 })}
            >
              Open Ambulance Console
            </Link>
          </Button>
        )}
        {id && (
          <Button variant="outline" asChild>
            <Link href={`/dashboard/hospital?hospital=${id}`}>Open Hospital Dashboard</Link>
          </Button>
        )}
      </div>
      {c && (
        <>
          <p>
            Destination / last site · {c.hospital?.name ?? "Unselected"} · Estimated arrival {eta(c)} IST ·{" "}
            {c.last?.preparation ?? "Preparation unreported"}
          </p>
          <strong>Current recommendation and alternatives</strong>
          {c.result?.primary ? (
            [c.result.primary, ...c.result.backups].map((x) => <p key={x.hospitalId}>{x.selectionExplanation}</p>)
          ) : (
            <p>{c.working ? "Coordinate manually" : "Case closed"}</p>
          )}
          <strong>Request and reservation history</strong>
          {!c.records.length && "No requests"}
          {c.records.map((r) => (
            <p key={r.id}>
              {clock(r.createdAt)} · {r.id} · {r.hospitalId} · {status(r)} {r.rejection}{" "}
              {r.state === "confirmed" && ` · Expires ${clock(r.expiresAt)}`}
            </p>
          ))}
        </>
      )}
      {site && h && (
        <>
          <p>
            {activity(site)} · {site.report.status} · {site.report.message} · Last confirmed{" "}
            {h.confirmedAt == null ? "Unknown" : clock(h.confirmedAt)}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              verify(h.id);
              toast("Verification requested. Report unchanged.");
            }}
          >
            Request verification
          </Button>
          <Resources sites={[site]} />
          <p>
            Incoming ·{" "}
            {[...site.pending, ...site.holds].map((r) => `${r.emergencyId} ${status(r)}`).join(", ") || "None"}
          </p>
          <p>
            Specialists ·{" "}
            {Object.entries(h.specialists)
              .map(([k, v]) => `${human(k)} ${v.status}`)
              .join(", ")}
          </p>
          <p>
            Facilities ·{" "}
            {Object.entries(h.facilities)
              .map(([k, v]) => `${human(k)} ${v.installed ? v.status : "absent"}`)
              .join(", ")}
          </p>
        </>
      )}
      {!c &&
        !site &&
        n.sites
          .filter((x) => !x.current || x.free.icu === 0 || n.settings.offline)
          .map((x) => (
            <Button variant="outline" key={x.h.id} onClick={() => review(x.h.id)}>
              {x.h.name} · {x.report.status} · ICU {x.free.icu ?? "?"}
            </Button>
          ))}
      <strong>Simulation history</strong>
      <History id={c || site ? focus : ""} />
    </DialogContent>
  );
}
