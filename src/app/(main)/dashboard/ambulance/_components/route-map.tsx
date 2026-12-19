import { useEffect, useMemo, useState } from "react";

import dynamic from "next/dynamic";

import { MapPinned } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Hospital, Point } from "@/lib/goldenroute/model";
import type { Candidate } from "@/lib/goldenroute/recommendation";
import { fetchRoad, type Road } from "@/lib/goldenroute/road";
import { haversine } from "@/lib/goldenroute/routing";
import { useGoldenRoute } from "@/stores/goldenroute/provider";

import { type Actions, Check, stateLabel } from "./controls";

const MapClient = dynamic(() => import("./map-client"), {
  ssr: false,
  loading: () => <p className="bg-muted grid h-96 place-items-center">Loading Mumbai map…</p>,
});
type Base = Actions & { all: Candidate[]; point: Point; pick: (p: Point) => void };
export type MapProps = Base & {
  sites: Hospital[];
  route?: Candidate;
  line?: Road["line"];
  offline: boolean;
  failed: boolean;
  fail: () => void;
  retry: () => void;
  control: { mode: string };
};
function useRoad(point: Point, route: Candidate | undefined, disabled: boolean) {
  const [attempt, set] = useState(0);
  const [result, save] = useState<{ key: string; road?: Road & { cached: boolean } }>({ key: "" });
  const a = point.latitude,
    b = point.longitude,
    c = route?.coordinates.latitude,
    d = route?.coordinates.longitude;
  const key = [a, b, c, d, attempt, disabled].join("/");
  useEffect(() => {
    if (disabled || c == null || d == null) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const road = await fetchRoad({ latitude: a, longitude: b }, { latitude: c, longitude: d }, controller.signal);
      if (!controller.signal.aborted) save({ key, road });
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, a, b, c, d, disabled]);
  return {
    road: disabled || result.key !== key ? undefined : result.road,
    loading: result.key !== key,
    retry: () => set(attempt + 1),
  };
}
export function RouteMap(props: Base) {
  const { point, all, selected, focused, locked } = props;
  const { hospitals, settings } = useGoldenRoute((s) => s.snapshot);
  const [failed, fail] = useState(false);
  const [hide, toggle] = useState(false);
  const [control, setControl] = useState({ mode: "route" });
  const sites = useMemo(
    () =>
      hide && all.length
        ? hospitals.filter(
            (h) => all.some((c) => c.hospitalId === h.id && c.rank) || h.id === selected || h.id === focused,
          )
        : hospitals,
    [hospitals, all, hide, selected, focused],
  );
  const target = all.find((c) => c.hospitalId === (focused ?? selected)) ?? all.find((c) => c.rank === 1);
  const route = target?.rank ? target : undefined;
  const site = hospitals.find((h) => h.id === focused);
  const disabled = settings.offline || !!settings.comparison || settings.closed.length > 0;
  const { road, loading, retry } = useRoad(point, route, disabled);
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPinned className="size-4" />
          Mumbai network
        </CardTitle>
        <CardDescription>
          {hospitals.length} fictional hospitals · {locked ? "Pickup locked" : "Click the map or drag A to set pickup"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex flex-wrap gap-1">
          {[
            ["all", "Fit all"],
            ["pickup", "Pickup"],
            ["route", "Best route"],
          ].map(([mode, label]) => (
            <Button
              key={mode}
              variant="outline"
              size="sm"
              disabled={mode === "route" && !all.some((c) => c.rank === 1)}
              onClick={() => {
                if (mode === "route") {
                  const best = all.find((c) => c.rank === 1);
                  if (best) props.focus(best.hospitalId);
                }
                setControl({ mode });
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <MapClient
          {...props}
          sites={sites}
          route={route}
          line={road?.line}
          offline={settings.offline}
          failed={failed}
          fail={() => fail(true)}
          retry={() => fail(false)}
          control={control}
        />
        <div className="flex flex-wrap items-start justify-between gap-2">
          <details className="text-xs">
            <summary className="cursor-pointer font-medium">Map legend</summary>
            <p className="max-w-64 pt-2 leading-5">
              A Pickup · + Hospital · 1 Recommended · 2/3 Backups · ? Verify · × Excluded · ✓ Destination
            </p>
          </details>
          {!!all.length && <Check label="Hide unsuitable" on={hide} change={toggle} />}
        </div>
        {settings.closed.length > 0 && <p role="status">Flood closure · {settings.closed.join(", ")}</p>}
        {target && (
          <div className="bg-muted flex flex-col gap-2 rounded-lg p-3 text-xs">
            <strong className="text-sm">
              {target.name} · {target.locality}
            </strong>
            <p>
              {stateLabel(target)} · {target.freshness.status} · {target.straightLineDistanceKm.toFixed(1)} km direct
            </p>
            {route ? (
              <>
                <p>
                  Simulated road estimate {route.estimatedRoadDistanceKm?.toFixed(1)} km ·{" "}
                  {route.estimatedTravelMinutes} min travel · Ready in {route.estimatedReadyMinutes} min
                </p>
                {road ? (
                  <p>
                    {road.cached && "Cached "}OSRM road preview · {road.km.toFixed(1)} km · {road.minutes} min standard
                    driving. Ranking uses simulated traffic.
                  </p>
                ) : (
                  <p>
                    Dashed line is approximate, for planning only. {!disabled && loading && "Loading road…"}
                    {!disabled && !loading && (
                      <Button size="sm" variant="outline" onClick={retry}>
                        Road unavailable · Retry
                      </Button>
                    )}
                  </p>
                )}
              </>
            ) : (
              <p>
                {target.exclusionExplanation}{" "}
                {target.estimatedTravelMinutes != null && `Travel estimate ${target.estimatedTravelMinutes} min.`}
              </p>
            )}
            <p>{target.disruptionWarnings.join(" ")}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => props.inspect(target.hospitalId)}>
                View details
              </Button>
              {route && (
                <Button
                  size="sm"
                  disabled={locked || selected === route.hospitalId}
                  onClick={() => props.select(route.hospitalId)}
                >
                  Select destination
                </Button>
              )}
            </div>
          </div>
        )}
        {!target && site && (
          <p>
            {site.name} · {site.locality} · {haversine(point, site.coordinates).toFixed(1)} km direct · Run matching to
            check availability.
          </p>
        )}
        {(failed || settings.offline) && (
          <details>
            <summary className="cursor-pointer">Local hospital directory</summary>
            {hospitals.map((h) => (
              <p key={h.id}>
                {h.name} · {h.locality} · {haversine(point, h.coordinates).toFixed(1)} km direct
              </p>
            ))}
          </details>
        )}
      </CardContent>
    </Card>
  );
}
