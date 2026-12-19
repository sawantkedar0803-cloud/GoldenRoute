import { useState } from "react";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { minute } from "@/lib/goldenroute/constants";
import type { Hospital } from "@/lib/goldenroute/model";
import { clock, duration, matches, needs, requests, status } from "@/lib/goldenroute/operations";
import { localRoute } from "@/lib/goldenroute/routing";
import { useGoldenRoute } from "@/stores/goldenroute/provider";

export function Queue({
  hospital: h,
  open,
  reservations = false,
}: {
  hospital: Hospital;
  open: (id: string) => void;
  reservations?: boolean;
}) {
  const s = useGoldenRoute((v) => v.snapshot);
  const now = s.settings.now;
  const [filter, set] = useState("All");
  const [query, search] = useState("");
  const list = requests(s, h.id)
    .filter((r) => (reservations ? r.confirmedAt != null : filter === "Completed" || r.state !== "completed"))
    .filter((r) => filter === "All" || status(r) === filter)
    .filter((r) => matches(query, r.emergencyId, r.request?.ambulanceId ?? "", r.request?.locality ?? "", r.id))
    .sort((a, b) => Number(b.state === "pending") - Number(a.state === "pending"));
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {reservations ? "Reservations" : "Incoming requests"} · {h.name}
        </CardTitle>
        <CardDescription>
          {reservations
            ? "Confirmed holds and occupancy history. Times follow the simulation clock."
            : "Pending requests use no capacity. Review each request before committing resources."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Input
            className="max-w-sm min-w-48 flex-1"
            type="search"
            aria-label="Search requests"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Emergency, ambulance or locality"
          />
          <NativeSelect aria-label="Request status" value={filter} onChange={(e) => set(e.target.value)}>
            {(reservations
              ? ["All", "Accepted", "Expired", "Completed", "Released", "Cancelled"]
              : ["All", "Pending", "Accepted", "Rejected", "Expired", "Completed", "Released", "Cancelled"]
            ).map((x) => (
              <NativeSelectOption key={x}>{x}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {!list.length && (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-6 text-center text-sm">
            <strong>No matching {reservations ? "reservations" : "requests"}</strong>
            <p className="text-muted-foreground">Check filters or send a pre-alert to {h.name}.</p>
            <Button variant="outline" asChild>
              <Link href="/dashboard/ambulance">Open Ambulance Console</Link>
            </Button>
          </div>
        )}
        {list.map((r) => {
          const e = r.request;
          if (!e) return <p key={r.id}>Missing emergency {r.emergencyId}. Reset the demo.</p>;
          const eta = localRoute(e.pickup, h, s.settings).estimatedTravelMinutes;
          const blocked = s.settings.closed.includes(h.corridor);
          return (
            <article key={r.id} className="flex flex-wrap items-center gap-4 rounded-lg border p-4 text-sm">
              <div className="min-w-40 flex-1">
                <div className="flex flex-wrap gap-2">
                  <strong>
                    {e.id} · {e.ambulanceId}
                  </strong>
                  <Badge variant={r.state === "pending" ? "default" : "secondary"}>{status(r)}</Badge>
                </div>
                <p>
                  {e.category} · {e.ageGroup} · {e.priority}
                </p>
                <p className="text-muted-foreground text-xs">
                  {e.locality} · Sent {clock(r.createdAt)} · {Math.floor((now - r.createdAt) / minute)} min ago
                </p>
              </div>
              <div className="min-w-40 flex-1">
                <p className="font-medium">{needs(e)}</p>
                <p className="text-muted-foreground text-xs">
                  {blocked || eta == null
                    ? "Route unavailable"
                    : `Simulated arrival ${clock(r.createdAt + eta * minute)}`}
                </p>
                {r.rejection && <p>Declined · {r.rejection}</p>}
              </div>
              <div className="min-w-40 flex-1 text-xs">
                <strong>
                  {r.id} · {h.id}
                </strong>
                {r.confirmedAt != null && (
                  <p>
                    Confirmed {clock(r.confirmedAt)} · Preparation: {r.preparation}
                  </p>
                )}
                {r.state === "completed" && (
                  <p>{r.restoredAt != null ? "Occupancy cleared" : "Occupied after handover"}</p>
                )}
                {r.arrivedAt != null && <p>Arrived {clock(r.arrivedAt)}</p>}
                {r.arrivedAt == null && ["pending", "confirmed"].includes(r.state) && (
                  <p className="tabular-nums">
                    Expires {clock(r.expiresAt)} · {duration(r.expiresAt - now)} left
                  </p>
                )}
              </div>
              <Button variant={r.state === "pending" ? "default" : "outline"} onClick={() => open(r.id)}>
                {r.state === "pending" ? "Review request" : "View details"}
              </Button>
            </article>
          );
        })}
      </CardContent>
    </Card>
  );
}
export function History({ hospitalId }: { hospitalId: string }) {
  const [q, set] = useState("");
  const events = useGoldenRoute((v) => v.history);
  const list = events
    .map((item, i) => ({ ...item, id: i + 1 }))
    .filter((x) => x.hospitalId === hospitalId && matches(q, x.event, x.emergencyId ?? "", x.reservationId ?? ""))
    .reverse();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity history · {hospitalId}</CardTitle>
        <CardDescription>Simulated activity, newest first</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Input
          type="search"
          aria-label="Filter activity"
          className="max-w-sm"
          placeholder="Event or emergency ID"
          value={q}
          onChange={(ev) => set(ev.target.value)}
        />
        {!list.length && <p>No matching activity.</p>}
        {list.map((x) => (
          <div className="flex flex-wrap gap-3 border-t py-2 text-sm" key={x.id}>
            <span className="text-muted-foreground tabular-nums">
              #{x.id} · {clock(x.at)} IST
            </span>
            <strong>
              {x.emergencyId} {x.reservationId}
            </strong>
            <span className="break-all">{x.event}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
