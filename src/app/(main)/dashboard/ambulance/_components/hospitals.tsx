import { cn } from "cn";
import { Hospital } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { checklist, duration } from "@/lib/goldenroute/operations";
import { type Candidate, candidates, type Recommendation, ranked } from "@/lib/goldenroute/recommendation";
import { useDraft, useGoldenRoute } from "@/stores/goldenroute/provider";

import { type Actions, requirements, stateLabel, time } from "./controls";

export function AlertStatus({ id }: { id: string }) {
  const s = useGoldenRoute((v) => v.snapshot);
  const store = useGoldenRoute((v) => v.releaseReservation);
  const records = s.reservations.filter((r) => r.emergencyId === id);
  if (!records.length) return null;
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm" aria-live="polite">
      {records.map((r) => {
        const h = s.hospitals.find((x) => x.id === r.hospitalId);
        return (
          <div key={r.id} className="flex flex-col items-start gap-1">
            <strong>
              {h?.name} · {time(r.createdAt)}
            </strong>
            {r.state === "pending" && (
              <>
                <p>Awaiting hospital response · No resources reserved. Continue crew coordination.</p>
                <Button variant="outline" size="sm" onClick={() => store(r.id, "cancelled")}>
                  Cancel pre-alert
                </Button>
              </>
            )}
            {r.state === "confirmed" && (
              <>
                <p>
                  Accepted · Reservation confirmed ·{" "}
                  {r.arrivedAt != null ? "Arrived" : `${duration(r.expiresAt - s.settings.now)} remaining`}
                </p>
                <p>
                  Preparation · {r.preparation} · {r.tasks?.length ?? 0}/{r.request ? checklist(r.request).length : 0}{" "}
                  tasks
                </p>
              </>
            )}
            {r.state === "completed" && <p>Handover completed · {r.completedAt != null && time(r.completedAt)}</p>}
            {r.rejection && <p>Rejected · {r.rejection}. Review the next eligible option.</p>}
            {!r.rejection && !["pending", "confirmed", "completed"].includes(r.state) && <p>Request {r.state}</p>}
          </div>
        );
      })}
    </div>
  );
}
function Option({ c, actions }: { c: Candidate; actions: Actions }) {
  const [draft] = useDraft();
  const first = c.rank === 1;
  const chosen = actions.selected === c.hospitalId;
  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-3",
        actions.focused === c.hospitalId && "ring-ring ring-2",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <Badge variant={first ? "default" : "secondary"}>
          {first ? "Recommended" : `#${c.rank} · +${c.differenceMinutes} min`}
        </Badge>
        {chosen && <Badge variant="outline">Destination</Badge>}
      </div>
      <button type="button" className="cursor-pointer text-left" onClick={() => actions.focus(c.hospitalId)}>
        <strong className="block text-base">{c.name}</strong>
        <span className="text-muted-foreground text-xs">
          {c.hospitalId} · {c.locality} · {c.freshness.status}
        </span>
      </button>
      <div className="text-muted-foreground flex flex-wrap items-end gap-x-4 gap-y-1 text-xs">
        <p>
          Estimated readiness
          <strong className="text-foreground block text-xl tabular-nums">{c.estimatedReadyMinutes} min</strong>
        </p>
        <p>
          Travel<span className="text-foreground block text-sm font-medium">{c.estimatedTravelMinutes} min</span>
        </p>
        <p>
          Prep<span className="text-foreground block text-sm font-medium">{c.timing?.preparationMinutes} min</span>
        </p>
      </div>
      <p className="text-xs">Available · {requirements(draft.request)}</p>
      {first && (
        <>
          <p className="text-muted-foreground text-xs">
            {c.freshness.message} Simulated ETA · {c.timing?.assumption}
          </p>
          <p className="text-xs">
            Hospital {c.alert?.state ?? "not contacted"} · Reservation {c.reservationStatus}
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">Why this hospital?</summary>
            <p className="py-1">{c.selectionExplanation}</p>
            <p>
              Travel, prep and mobilisation overlap. MAX({c.estimatedTravelMinutes}, {c.timing?.preparationMinutes},{" "}
              {c.timing?.specialistMinutes}) = {c.estimatedReadyMinutes} min.
            </p>
          </details>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={first ? "default" : "outline"}
          disabled={actions.locked || chosen}
          onClick={() => actions.select(c.hospitalId)}
        >
          {chosen ? "Selected" : "Select Destination"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => actions.inspect(c.hospitalId)}>
          Details
        </Button>
      </div>
    </article>
  );
}
export function Hospitals({
  result: r,
  actions,
  compare,
  send,
  stale,
}: {
  result?: Recommendation;
  actions: Actions;
  compare: () => void;
  send: () => void;
  stale: boolean;
}) {
  const [draft] = useDraft();
  const completed = useGoldenRoute((s) =>
    s.emergencies.some((e) => e.id === draft.request.id && e.status === "completed"),
  );
  const emptyText = completed
    ? "Case closed after handover. Reset the demo for a new case."
    : "Review and confirm requirements to rank hospitals.";
  const all = r ? candidates(r) : [];
  const nearest = all.find((c) => c.hospitalId === r?.baselines.nearest?.hospitalId);
  const destination = all.find((c) => c.hospitalId === actions.selected);
  const pair = useGoldenRoute((s) => s.snapshot.settings.comparison);
  const advantage = r?.baselines.fastestEligible?.differenceMinutes;
  return (
    <Card id="matches" className="min-w-0 scroll-mt-16">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Hospital className="size-4" />
          Hospital matches
        </CardTitle>
        <CardDescription>
          {r
            ? `${r.evaluated} evaluated · ${ranked(r).length} eligible · ${r.verification.length} verify · ${r.ineligible.length} excluded · ${r.unreachable.length} unreachable`
            : emptyText}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <AlertStatus id={draft.request.id} />
        {!r && !completed && (
          <div className="flex flex-col gap-2 rounded-lg border border-dashed p-4">
            <strong>{stale ? "Requirements changed" : "No hospital selected"}</strong>
            <p className="text-muted-foreground">
              {stale
                ? "Previous results are outdated. Confirm again to refresh."
                : "Matching checks required resources and report freshness before comparing travel and preparation."}
            </p>
            <p>{requirements(draft.request) || "Add at least one requirement."}</p>
          </div>
        )}
        {r && (
          <>
            {destination && (
              <div className="bg-muted flex flex-col gap-2 rounded-lg p-3">
                <strong>Destination · {destination.name}</strong>
                {!destination.rank && (
                  <p role="alert">
                    Destination needs review. {destination.exclusionExplanation} Resolve any active request before
                    changing destination.
                  </p>
                )}
                <Button disabled={actions.locked || !destination.rank} onClick={send}>
                  Send Pre-Alert
                </Button>
              </div>
            )}
            {pair && advantage != null && advantage > 0 && (
              <div className="bg-muted rounded-lg p-3">
                <strong>{advantage} minutes earlier estimated readiness</strong>
                <p>
                  Controlled simulation · The shorter trip needs more preparation. {r.primary?.name} can prepare during
                  travel.
                </p>
              </div>
            )}
            {!r.primary && <p role="alert">{r.guidance}</p>}
            {r.primary && <Option c={r.primary} actions={actions} />}
            {nearest && (
              <details>
                <summary className="cursor-pointer font-medium">Why not the nearest hospital?</summary>
                <p className="pt-2">
                  {nearest.name} · {nearest.straightLineDistanceKm.toFixed(2)} km direct · {stateLabel(nearest)} ·{" "}
                  {nearest.freshness.status}
                </p>
                <p>
                  {nearest.rank === 1
                    ? "The nearest hospital is also recommended."
                    : nearest.exclusionExplanation || nearest.selectionExplanation}
                </p>
              </details>
            )}
            <Button variant="outline" onClick={compare}>
              Compare hospitals
            </Button>
            {r.backups.map((c) => (
              <Option key={c.hospitalId} c={c} actions={actions} />
            ))}
            {Object.entries({
              "Other eligible": r.remaining,
              "Verification required": r.verification,
              Ineligible: r.ineligible,
              Unreachable: r.unreachable,
            }).map(([label, list]) => (
              <details key={label} className="border-t pt-2">
                <summary className="cursor-pointer font-medium">
                  {label} ({list.length})
                </summary>
                {list.map((c) => (
                  <button
                    type="button"
                    key={c.hospitalId}
                    onClick={() => actions.inspect(c.hospitalId)}
                    className="hover:bg-muted block w-full cursor-pointer rounded-md p-2 text-left"
                  >
                    {c.name} · {c.locality}
                    <span className="text-muted-foreground block text-xs">
                      {c.exclusionExplanation || `Ready in ${c.estimatedReadyMinutes} min`}
                    </span>
                  </button>
                ))}
              </details>
            ))}
            <p className="text-muted-foreground text-xs">{r.guidance}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
