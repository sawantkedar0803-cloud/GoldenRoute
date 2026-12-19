import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { EmergencyRequest, Hospital } from "@/lib/goldenroute/model";
import { type Candidate, candidates, type Recommendation } from "@/lib/goldenroute/recommendation";
import { useDraft, useGoldenRoute } from "@/stores/goldenroute/provider";

import { type Actions, requirements, stateLabel, time } from "./controls";
export type Modal = { type: "inspect" | "compare" | "send"; ids: string[] };
export function Dialogs({
  modal,
  change,
  result,
  actions,
  confirm,
}: {
  modal: Modal;
  change: (v?: Modal) => void;
  result: Recommendation;
  actions: Actions;
  confirm: () => void;
}) {
  const [draft] = useDraft();
  const e = draft.request;
  const sites = useGoldenRoute((s) => s.snapshot.hospitals);
  const all = candidates(result);
  const selected = modal.ids.flatMap((id) => all.filter((c) => c.hospitalId === id));
  const first = selected.at(0);
  if (!first) return null;
  const titles = { inspect: "Hospital details", compare: "Compare hospitals", send: "Confirm pre-alert" };
  const rows = comparisonRows(e, sites);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) change();
      }}
    >
      <DialogContent className="max-h-[88dvh] min-w-0 overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{titles[modal.type]}</DialogTitle>
          <DialogDescription>
            {e.id} · {e.ambulanceId} · {e.locality} · {e.category} · {e.priority} · {requirements(e)}
          </DialogDescription>
        </DialogHeader>
        {modal.type === "send" ? (
          <>
            <strong>
              {first.name} · {first.locality}
            </strong>
            <p>
              Estimated arrival {time(result.asOf + (first.estimatedTravelMinutes ?? 0) * 60000)} ·{" "}
              {first.estimatedTravelMinutes} min simulated travel
            </p>
            <p>
              {first.freshness.message} {first.disruptionWarnings.join(" ")} {first.exclusionExplanation}
            </p>
            <p>Local simulation only. Sending a request does not reserve resources or guarantee admission.</p>
            <Button disabled={!first.rank || actions.locked || actions.selected !== first.hospitalId} onClick={confirm}>
              Confirm & send
            </Button>
          </>
        ) : (
          <div className="min-w-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hospital</TableHead>
                  {selected.map((c, i) => (
                    <TableHead key={c.hospitalId} className="h-auto min-w-48 py-2">
                      {modal.type === "compare" ? (
                        <NativeSelect
                          aria-label={`Hospital ${i + 1}`}
                          value={c.hospitalId}
                          onChange={(ev) =>
                            change({ ...modal, ids: modal.ids.map((id, j) => (i === j ? ev.target.value : id)) })
                          }
                        >
                          {all.map((item) => (
                            <NativeSelectOption
                              key={item.hospitalId}
                              value={item.hospitalId}
                              disabled={modal.ids.includes(item.hospitalId) && item !== c}
                            >
                              {item.name}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      ) : (
                        c.name
                      )}
                      <p>
                        {c.hospitalId} · {c.locality}
                      </p>
                      {c.rank === 1 && <Badge>Recommended</Badge>}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(rows).map(([name, read]) => (
                  <TableRow key={name}>
                    <TableCell>{name}</TableCell>
                    {selected.map((c) => (
                      <TableCell key={c.hospitalId} className="max-w-72 align-top whitespace-normal">
                        {read(c)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell>Destination</TableCell>
                  {selected.map((c) => (
                    <TableCell key={c.hospitalId}>
                      <Button
                        size="sm"
                        disabled={!c.rank || actions.locked}
                        onClick={() => {
                          actions.select(c.hospitalId);
                          change();
                        }}
                      >
                        Select destination
                      </Button>
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
function comparisonRows(e: EmergencyRequest, sites: Hospital[]) {
  const rows: Record<string, (c: Candidate) => string | number> = {
    Match: (c) => stateLabel(c),
    "Estimated readiness": (c) => (c.rank ? `${c.estimatedReadyMinutes} min (+${c.differenceMinutes})` : "—"),
    "Simulated travel": (c) => (c.estimatedTravelMinutes == null ? "Unavailable" : `${c.estimatedTravelMinutes} min`),
    Preparation: (c) => `${c.timing?.preparationMinutes ?? c.hospitalPreparationMinutes} min`,
    Mobilisation: (c) => (c.timing ? `${c.timing.specialistMinutes} min` : "—"),
    "ICU / ventilators": (c) => `${c.effectiveCapacity.icu ?? "?"} / ${c.effectiveCapacity.ventilator ?? "?"}`,
    Requirements: (c) => {
      const site = sites.find((h) => h.id === c.hospitalId);
      if (!site) return "Unknown";
      return [
        ...Object.keys(e.resources).map(
          (k) => `${k} · ${c.effectiveCapacity[k as keyof Candidate["effectiveCapacity"]] ?? "unknown"} free`,
        ),
        ...e.specialists.map((k) => `${k} · ${site.specialists[k].status}`),
        ...e.facilities.map((k) => `${k} · ${site.facilities[k].status}`),
        e.blood && `${e.blood} · ${site.blood[e.blood]}`,
      ]
        .filter(Boolean)
        .join(", ");
    },
    Report: (c) => `${c.freshness.status} · ${c.freshness.message}`,
    "Response / reservation": (c) => `${c.alert?.state ?? "Not sent"} / ${c.reservationStatus}`,
    Explanation: (c) => c.selectionExplanation || c.exclusionExplanation,
  };
  return rows;
}
