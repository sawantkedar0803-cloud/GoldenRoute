import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";

import { divIcon, type LatLngTuple, latLngBounds } from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Point } from "@/lib/goldenroute/model";

import type { Panel } from "./control-room";

const center: LatLngTuple = [19.097, 72.89];
const xy = (p: Point): LatLngTuple => [p.latitude, p.longitude];
const layers = ["Hospitals", "Ambulances", "Emergencies", "Pending only", "ICU shortages", "Disruptions", "Routes"];
function Fit({ points, mode }: { points: LatLngTuple[]; mode: string }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    const coords: LatLngTuple[] = JSON.parse(key);
    if (mode.startsWith("reset") || !coords.length) map.setView(center, 11);
    else map.fitBounds(latLngBounds(coords), { padding: [30, 30], maxZoom: 13, animate: false });
  }, [mode, key, map]);
  return null;
}
function icon(symbol: string, selected: boolean, round: boolean) {
  let tone = symbol === "+" ? "bg-background text-foreground rounded-md" : "bg-amber-200 text-slate-950 rounded-md";
  if (["P", "✓", "A"].includes(symbol)) tone = "bg-blue-700 text-white rounded-md";
  if (round) tone = "bg-blue-700 text-white rounded-full";
  return divIcon({
    className: "",
    iconSize: [26, 26],
    html: `<div class="grid size-full place-items-center border font-bold shadow-md ${tone}${selected ? " ring-4 ring-red-500" : ""}">${symbol}</div>`,
  });
}
export default function NetworkMap({ n, focus, review }: Panel) {
  const [hidden, hide] = useState(["Pending only", "ICU shortages"]);
  const [mode, set] = useState("fit");
  const [failed, fail] = useState(false);
  const visible = (l: string) => !hidden.includes(l);
  const cases = n.live.filter((c) => !visible("Pending only") || c.last?.state === "pending");
  const pick = cases.find((c) => c.e.id === focus);
  const points = [...n.sites.map((x) => xy(x.h.coordinates)), ...n.live.map((c) => xy(c.e.pickup))];
  return (
    <Card className="min-w-0 gap-3 py-4">
      <CardHeader className="gap-2 px-4">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <CardTitle>Mumbai network</CardTitle>
          <div>
            <Button variant="ghost" size="sm" onClick={() => set(`fit${Date.now()}`)}>
              Fit network
            </Button>
            <Button variant="ghost" size="sm" onClick={() => set(`reset${Date.now()}`)}>
              Reset view
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {layers.map((l) => (
            <Button
              key={l}
              variant={visible(l) ? "secondary" : "outline"}
              size="xs"
              aria-label={l}
              aria-pressed={visible(l)}
              onClick={() => hide(visible(l) ? [...hidden, l] : hidden.filter((x) => x !== l))}
            >
              {visible(l) ? "✓ " : ""}
              {l}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="text-muted-foreground flex flex-col gap-2 px-4 text-xs">
        <MapContainer
          className="bg-muted relative z-0 h-[390px] w-full rounded-lg"
          center={center}
          zoom={11}
          zoomSnap={0.25}
          scrollWheelZoom={false}
        >
          <Fit points={points} mode={mode} />
          {!failed && (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              eventHandlers={{ tileerror: () => fail(true) }}
            />
          )}
          {n.sites.map(({ h, current, free, holds }) => {
            const closed = visible("Disruptions") && n.settings.closed.includes(h.corridor);
            if (!closed && (!visible("Hospitals") || (visible("ICU shortages") && free.icu !== 0))) return null;
            const chosen = h.id === focus || pick?.hospital?.id === h.id;
            let symbol = holds.length ? "R" : "+";
            if (free.icu === 0) symbol = "0";
            if (!current) symbol = "?";
            if (h.suspended || !h.open) symbol = "×";
            if (closed) symbol = "!";
            return (
              <Marker
                key={h.id}
                position={xy(h.coordinates)}
                title={`${h.id} ${h.name} · ${h.corridor}`}
                icon={icon(symbol, chosen, false)}
                zIndexOffset={chosen ? 700 : 0}
                eventHandlers={{ click: () => review(h.id) }}
              />
            );
          })}
          {(visible("Ambulances") || visible("Emergencies")) &&
            cases.map((c) => (
              <Marker
                key={c.e.id}
                position={xy(c.e.pickup)}
                title={[visible("Ambulances") && c.e.ambulanceId, visible("Emergencies") && c.e.id, c.state]
                  .filter(Boolean)
                  .join(" ")}
                icon={icon(
                  visible("Ambulances") ? ({ pending: "P", confirmed: "✓" }[String(c.last?.state)] ?? "A") : "E",
                  focus === c.e.id,
                  visible("Emergencies"),
                )}
                zIndexOffset={900}
                eventHandlers={{ click: () => review(c.e.id) }}
              />
            ))}
          {visible("Routes") &&
            pick?.hospital &&
            pick.selected?.estimatedTravelMinutes != null &&
            pick.state !== "Rejected" && (
              <Polyline
                positions={[xy(pick.e.pickup), xy(pick.hospital.coordinates)]}
                pathOptions={{ dashArray: "6 7" }}
              />
            )}
        </MapContainer>
        {failed && (
          <Button variant="outline" onClick={() => fail(false)}>
            Basemap unavailable · Retry tiles
          </Button>
        )}
        <p>
          + Current · ? Verify · × Suspended · 0 No ICU · R Reserved · ! Flood closure {n.settings.closed.join(", ")}
        </p>
        <p>Blue pickups · A Assigned · P Pending · ✓ Accepted · E Emergency only · No live GPS</p>
        <p>
          {pick
            ? `${pick.e.id} · ${pick.state} · ${pick.hospital?.name ?? "No destination"}`
            : (n.sites.find((x) => x.h.id === focus)?.h.name ?? "Select a marker to review")}{" "}
          · Dashed links are approximate.
        </p>
      </CardContent>
    </Card>
  );
}
