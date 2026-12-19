"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";

import { divIcon, type LatLngTuple, latLngBounds } from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMapEvents } from "react-leaflet";

import { Button } from "@/components/ui/button";
import type { Point } from "@/lib/goldenroute/model";

import type { MapProps } from "./route-map";

function coords(p: Point): LatLngTuple {
  return [p.latitude, p.longitude];
}
function icon(text: string, style: string, focus = false) {
  return divIcon({
    className: "",
    iconSize: [26, 26],
    iconAnchor: text === "A" ? [13, 32] : [13, 13],
    html: `<span class="grid size-full place-items-center border-2 border-background font-bold shadow-sm ${text === "A" ? "relative after:absolute after:top-full after:h-2 after:border-l-2 after:border-destructive" : ""} ${style} ${focus ? "ring-4 ring-ring" : ""}">${text}</span>`,
  });
}
function Layers({
  sites,
  point,
  pick,
  focus,
  focused,
  selected,
  all,
  route,
  line,
  offline,
  failed,
  fail,
  control,
  locked,
}: MapProps) {
  const map = useMapEvents({ click: (ev) => pick({ latitude: ev.latlng.lat, longitude: ev.latlng.lng }) });
  const lat = point.latitude,
    lng = point.longitude;
  const target = sites.find((h) => h.id === focused);
  const targetLat = target?.coordinates.latitude,
    targetLng = target?.coordinates.longitude;
  const routeLat = control.mode === "route" ? route?.coordinates.latitude : undefined,
    routeLng = control.mode === "route" ? route?.coordinates.longitude : undefined;
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    const bounds = latLngBounds(sites.map((h) => coords(h.coordinates))).extend([lat, lng]);
    if (control.mode === "pickup") map.setView([lat, lng], 14, { animate: false });
    else if (control.mode === "route" && routeLat != null && routeLng != null)
      map.fitBounds(
        [
          [lat, lng],
          [routeLat, routeLng],
        ],
        { padding: [46, 46], maxZoom: 14, animate: false },
      );
    else map.fitBounds(bounds, { padding: [26, 26], maxZoom: 12, animate: false });
  }, [map, control, sites, lat, lng, routeLat, routeLng]);
  useEffect(() => {
    if (targetLat != null && targetLng != null)
      map.panInside([targetLat, targetLng], { padding: [52, 52], animate: false });
  }, [map, targetLat, targetLng]);
  return (
    <>
      {!offline && !failed && (
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{ tileerror: fail }}
        />
      )}
      {route && (
        <Polyline
          positions={line ?? [coords(point), coords(route.coordinates)]}
          interactive={false}
          pathOptions={{ color: "var(--chart-5)", weight: 5, dashArray: line ? undefined : "7 8" }}
        />
      )}
      {sites.map((h) => {
        const c = all.find((x) => x.hospitalId === h.id);
        const active = h.id === selected;
        const highlighted = h.id === focused;
        let symbol = icon("+", "rounded-full bg-card text-card-foreground", highlighted);
        if (c?.rank === 1) symbol = icon("1", "rounded-full bg-primary text-primary-foreground", highlighted);
        else if (c?.rank && c.rank <= 3)
          symbol = icon(String(c.rank), "rounded-md bg-foreground text-background", highlighted);
        else if (c && !c.rank)
          symbol =
            c.status === "VERIFICATION_REQUIRED"
              ? icon("?", "rounded-full bg-muted text-foreground", highlighted)
              : icon("×", "rounded-md bg-muted text-muted-foreground", highlighted);
        if (active) symbol = icon("✓", "rounded-md bg-primary text-primary-foreground", highlighted);
        return (
          <Marker
            key={h.id}
            title={h.name}
            alt={h.name}
            position={coords(h.coordinates)}
            icon={symbol}
            zIndexOffset={active || highlighted ? 900 : 0}
            eventHandlers={{
              click: () => focus(h.id),
              keydown: (ev) => {
                if (ev.originalEvent.key === "Enter") focus(h.id);
              },
            }}
          >
            <Tooltip>
              {h.name} · {h.locality}
            </Tooltip>
          </Marker>
        );
      })}
      <Marker
        position={coords(point)}
        title="Pickup"
        alt="Pickup"
        icon={icon("A", "rounded-md bg-destructive text-white")}
        draggable={!locked}
        zIndexOffset={800}
        eventHandlers={{
          dragend: (ev) => {
            const p = ev.target.getLatLng();
            pick({ latitude: p.lat, longitude: p.lng });
          },
        }}
      />
    </>
  );
}
export default function MapClient(props: MapProps) {
  const [key, retry] = useState(0);
  return (
    <>
      <div className="isolate overflow-hidden rounded-lg border">
        <MapContainer
          key={key}
          center={coords(props.point)}
          zoom={11}
          scrollWheelZoom={false}
          className="h-[clamp(21rem,49vh,38rem)] w-full"
          style={{ background: "var(--muted)" }}
        >
          <Layers {...props} />
        </MapContainer>
      </div>
      {(props.failed || props.offline) && (
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
          Schematic view · Map tiles unavailable
          {!props.offline && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                retry(key + 1);
                props.retry();
              }}
            >
              Retry tiles
            </Button>
          )}
        </div>
      )}
    </>
  );
}
