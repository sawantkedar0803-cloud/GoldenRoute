import { useState } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { runScenario, scenarios } from "@/data/goldenroute/scenarios";
import { needs } from "@/lib/goldenroute/operations";
import { candidates } from "@/lib/goldenroute/recommendation";
import { useDraft, useGoldenRouteStore } from "@/stores/goldenroute/provider";

import { Trace } from "../../_components/experiment";

const descriptions = [
  "Kurla · Nearest ICU full. Expect an eligible alternative.",
  "Kurla · Two sites prepare in parallel. Expect Horizon to beat the shorter trip.",
  "Dadar · Old capacity report. Expect verification at Apex.",
  "Andheri · Two requests, one ICU bed. Expect one confirmation.",
  "Kurla · Flood closure. Expect an unreachable local hospital.",
  "Kurla · Severe Sion-Panvel congestion. Expect a change of leader.",
  "Kurla · Primary declines. Expect another destination.",
  "Kurla · Nine ICU beds requested. Expect manual coordination.",
  "Kurla · Offline reports. Expect verification and no primary.",
  "Andheri · First crew reserves the bed. Expect zero free for the next crew.",
];
function inspect(i: number) {
  const data = runScenario(i + 1);
  const { before, after: r, confirmations } = data;
  const all = candidates(r);
  const care = all.find((x) => x.hospitalId === "H005");
  const change = !!r.primary && r.primary.hospitalId !== before.primary?.hospitalId;
  const observed = [
    r.baselines.nearest?.suitable === false && !!r.primary,
    r.primary?.hospitalId === "H002" && r.backups[0]?.differenceMinutes === 13,
    r.verification.some((x) => x.hospitalId === "H003"),
    confirmations[0]?.ok && confirmations[1]?.ok === false,
    r.unreachable.some((x) => x.hospitalId === "H001") && change,
    change,
    change && r.ineligible.some((x) => x.reasons.some((y) => y.code === "REJECTED")),
    !r.primary && !r.backups.length,
    !r.primary && r.verification.length > 0,
    care?.effectiveCapacity.icu === 0 && !!r.primary,
  ][i];
  return { ...data, observed, i };
}
export function Library() {
  const [item, set] = useState<ReturnType<typeof inspect> | undefined>(undefined);
  const [full, expand] = useState(false);
  const [asked, ask] = useState(false);
  const store = useGoldenRouteStore();
  const [, draft] = useDraft();
  const r = item?.after;
  return (
    <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
      {scenarios.map((name, i) => (
        <Card key={name} className="gap-3 py-4">
          <CardHeader>
            <CardTitle>
              {i + 1}. {name}
            </CardTitle>
            <CardDescription>{descriptions[i]}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                set(inspect(i));
                expand(false);
              }}
            >
              Run Scenario
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                set(inspect(i));
                expand(true);
              }}
            >
              View Details
            </Button>
          </CardContent>
        </Card>
      ))}
      <Dialog
        open={!!item}
        onOpenChange={() => {
          set(undefined);
          ask(false);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-auto text-sm sm:max-w-3xl [&>*]:min-w-0">
          {item && r && (
            <>
              <DialogHeader>
                <DialogTitle>Decision trace · {item.name}</DialogTitle>
                <DialogDescription>{descriptions[item.i]}</DialogDescription>
              </DialogHeader>
              <strong>
                {item.observed ? "Expected behaviour observed" : "Check result"} · {item.emergency.id} ·{" "}
                {needs(item.emergency)}
              </strong>
              <p>
                Geographically nearest · {r.baselines.nearest?.hospitalId} {r.baselines.nearest?.reason}
              </p>
              {item.i !== 1 && item.before.primary?.hospitalId !== r.primary?.hospitalId && (
                <p>
                  Original primary · {item.before.primary?.name} ({item.before.primary?.estimatedReadyMinutes} min)
                </p>
              )}
              {item.confirmations.map((x, i) => (
                <p key={x.reason}>
                  Request {i + 1} · {x.ok ? "Accepted" : x.reason} · Carewell ICU now{" "}
                  {candidates(r).find((h) => h.hospitalId === "H005")?.effectiveCapacity.icu}
                </p>
              ))}
              <p>
                {r.evaluated} evaluated · {r.verification.length} need verification · {r.ineligible.length} excluded ·{" "}
                {r.unreachable.length} otherwise eligible but blocked
              </p>
              <p>{r.primary?.selectionExplanation ?? r.guidance}</p>
              {r.primary && (
                <p>
                  Readiness = max({r.primary.estimatedTravelMinutes}, {r.primary.timing?.preparationMinutes},{" "}
                  {r.primary.timing?.specialistMinutes}) = {r.primary.estimatedReadyMinutes} min
                </p>
              )}
              {r.backups.map((b) => (
                <p key={b.hospitalId}>
                  {b.name} · {b.estimatedReadyMinutes} min (+{b.differenceMinutes})
                </p>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => expand(!full)}>
                  {full ? "Hide calculations" : "Show calculations"}
                </Button>
                <Button onClick={() => ask(true)}>Open in dashboard</Button>
              </div>
              {asked && (
                <>
                  <p>
                    Replace the current coordination session and draft with this scenario? Choose a dashboard to
                    confirm.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["ambulance", "hospital", "control-room"].map((path) => (
                      <Button key={path} variant="outline" asChild>
                        <Link
                          href={`/dashboard/${path}`}
                          onClick={() => {
                            store.getState().restore(item.session);
                            draft({ request: item.emergency, dirty: false, confirmed: true, scenario: item.i + 1 });
                          }}
                        >
                          Confirm · {path}
                        </Link>
                      </Button>
                    ))}
                  </div>
                </>
              )}
              {full && <Trace r={r} compact emergency={item.emergency} />}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
