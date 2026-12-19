import { useState } from "react";

import Link from "next/link";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { minute } from "@/lib/goldenroute/constants";
import { effectiveCapacity, eligibility } from "@/lib/goldenroute/eligibility";
import { type Hospital, resources as keys } from "@/lib/goldenroute/model";
import { checklist, clock, human, labels, needs, reasons, requests, status } from "@/lib/goldenroute/operations";
import { candidates } from "@/lib/goldenroute/recommendation";
import { useDraft, useGoldenRoute, useGoldenRouteStore } from "@/stores/goldenroute/provider";

export function Review({
  hospital: h,
  id,
  close,
  resources,
}: {
  hospital: Hospital;
  id: string;
  close: () => void;
  resources: () => void;
}) {
  const [action, set] = useState("");
  const [reason, choose] = useState("");
  const [note, write] = useState("");
  const [error, report] = useState("");
  const store = useGoldenRouteStore();
  const [, draft] = useDraft();
  const s = useGoldenRoute((v) => v.snapshot);
  const r = s.reservations.find((item) => item.id === id && item.hospitalId === h.id);
  const e = r?.request;
  const result = useGoldenRoute((v) => v.results[r?.emergencyId ?? ""]);
  if (!r || !e)
    return (
      <p role="alert">
        Request no longer available. <Button onClick={close}>Close</Button>
      </p>
    );
  const check = eligibility(h, e, s);
  const free = effectiveCapacity(h, s);
  const site = result && candidates(result).find((c) => c.hospitalId === h.id);
  const alternative = result?.primary;
  const tasks = checklist(e);
  const checked = r.tasks ?? [];
  const pending = r.state === "pending";
  const active = r.state === "confirmed";
  function begin(next: string) {
    report("");
    set(next);
  }
  const confirm = () => {
    const a = store.getState();
    const current = a.snapshot.reservations.find((x) => x.id === id);
    if (current?.state !== r.state) return report("Request changed. Reopen it to review.");
    if (action === "Accept and Reserve") {
      if (current.state !== "pending") return report("Request no longer pending.");
      const answer = a.acceptEmergency(id);
      if (!answer.ok) {
        report(answer.reason);
        set("");
        return;
      }
      toast.success("Accepted and reserved");
    } else if (action === "Reject Request") {
      if (!reason || !a.rejectEmergency(e.id, h.id, reason, note, id))
        return report("Choose a reason for a pending request.");
      toast.success("Rejection recorded. Crew can review alternatives.");
    } else if (action === "Mark Arrived") a.markArrived(id);
    else if (action === "Complete Handover" && current.arrivedAt != null) a.releaseReservation(id, "completed");
    else if (action === "Restore occupied capacity") a.restoreOccupancy(id);
    else if (action === "Release reservation") a.releaseReservation(id);
    else if (action === "Cancel reservation") a.releaseReservation(id, "cancelled");
    else return report("Reopen the current request.");
    close();
  };
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] min-w-0 overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {action || "Emergency details"} · {e.id}
          </DialogTitle>
          <DialogDescription>
            {h.name} · {r.id} · {status(r)} · {e.ambulanceId} from {e.locality}
          </DialogDescription>
        </DialogHeader>
        <div className="bg-muted flex flex-col gap-1 rounded-lg p-3 text-sm">
          <strong>
            {e.category} · {e.ageGroup} · {e.priority}
          </strong>
          <p>
            Sent {clock(r.createdAt)} · Estimated arrival{" "}
            {site?.estimatedTravelMinutes != null
              ? clock(r.createdAt + site.estimatedTravelMinutes * minute)
              : "Unavailable"}{" "}
            · Prep {h.preparation} min
          </p>
          <p>Confirmed needs · {needs(e)}</p>
          {e.notes && <p>{e.notes}</p>}
          {r.rejection && <p>Rejected · {r.rejection}</p>}
          {r.completedAt != null && (
            <p>
              Handover completed at {clock(r.completedAt)} ·{" "}
              {r.restoredAt != null ? "Capacity restored" : "Resources remain occupied"}
            </p>
          )}
        </div>
        <div className="min-w-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {["Resource", "Required", "Free", "Reserved", "Status"].map((k) => (
                  <TableHead key={k}>{k}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys
                .filter((k) => e.resources[k])
                .map((k) => {
                  const reserved = requests(s, h.id).reduce(
                    (sum, item) => sum + (item.state === "confirmed" ? (item.resources[k] ?? 0) : 0),
                    0,
                  );
                  const match = (check.effectiveCapacity[k] ?? 0) >= (e.resources[k] ?? 0);
                  let state = match ? "Available" : "Insufficient";
                  if (active && match) state = "Held for this case";
                  if (free[k] == null || !["FRESH", "VERIFIED"].includes(check.freshness.status)) state = "Verify";
                  return (
                    <TableRow key={k}>
                      <TableCell>{labels[k]}</TableCell>
                      <TableCell>{e.resources[k]}</TableCell>
                      <TableCell>{free[k] ?? "Unknown"}</TableCell>
                      <TableCell>{reserved}</TableCell>
                      <TableCell>{state}</TableCell>
                    </TableRow>
                  );
                })}
              {[
                ...e.specialists.map((k) => [
                  k,
                  human(h.specialists[k].status) + (h.specialists[k].confirmed ? "" : " · Unconfirmed"),
                ]),
                ...e.facilities.map((k) => [
                  k,
                  h.facilities[k].installed ? human(h.facilities[k].status) : "Not installed",
                ]),
                ...(e.blood ? [[e.blood, human(h.blood[e.blood])]] : []),
              ].map(([k, v]) => (
                <TableRow key={k}>
                  <TableCell>{human(k)}</TableCell>
                  <TableCell>Yes</TableCell>
                  <TableCell colSpan={3}>{v}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {(pending || active) && !check.requiredResourceMatch && !error && (
          <p role="alert" className="text-destructive">
            {check.reasons.map((x) => x.message).join(" ")}
          </p>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        {(pending || r.rejection) && !site?.rank && (
          <div className="rounded-lg border p-3">
            <p>
              {alternative
                ? `Crew option · ${alternative.name} · ${alternative.estimatedReadyMinutes} min readiness`
                : "Verify availability manually and continue coordination."}
            </p>
            <Button asChild variant="link">
              <Link
                href="/dashboard/ambulance"
                onClick={() =>
                  draft({
                    request: store.getState().emergencies.find((x) => x.id === e.id) ?? e,
                    scenario: 0,
                    confirmed: true,
                    dirty: false,
                  })
                }
              >
                Review in Ambulance Console
              </Link>
            </Button>
          </div>
        )}
        {action ? (
          <>
            {action === "Reject Request" && (
              <>
                <Field>
                  <FieldLabel>Reason for rejection</FieldLabel>
                  <NativeSelect
                    aria-label="Reason for rejection"
                    className="w-full"
                    value={reason}
                    onChange={(ev) => choose(ev.target.value)}
                  >
                    <NativeSelectOption value="">Select reason</NativeSelectOption>
                    {reasons.map((k) => (
                      <NativeSelectOption key={k}>{k}</NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Input
                  aria-label="Fictional operational note"
                  placeholder="Optional operational note · No patient details"
                  maxLength={150}
                  value={note}
                  onChange={(ev) => write(ev.target.value)}
                />
              </>
            )}
            <p>
              Confirm this action for {e.id} at {h.name}?{" "}
              {action === "Complete Handover" && "Committed resources will remain occupied."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={action === "Reject Request" && !reason} onClick={confirm}>
                Confirm {action}
              </Button>
              <Button variant="outline" onClick={() => begin("")}>
                Back
              </Button>
            </div>
          </>
        ) : (
          <>
            {active && (
              <div className="flex flex-col gap-2">
                <strong>
                  {r.preparation} · {checked.length}/{tasks.length} preparation tasks
                </strong>
                <Progress aria-label="Preparation progress" value={(100 * checked.length) / tasks.length} />
                {tasks.map((t) => (
                  <FieldLabel key={t}>
                    <Checkbox
                      checked={checked.includes(t)}
                      onCheckedChange={(v) =>
                        store
                          .getState()
                          .updatePreparation(id, v ? [...checked, t] : checked.filter((k) => k !== t), "Preparing")
                      }
                    />
                    {t}
                  </FieldLabel>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    disabled={
                      checked.length !== tasks.length ||
                      !check.requiredResourceMatch ||
                      r.preparation === "Ready to receive"
                    }
                    onClick={() => store.getState().updatePreparation(id, checked, "Ready to receive")}
                  >
                    Ready to receive
                  </Button>
                  {r.arrivedAt == null ? (
                    <Button onClick={() => begin("Mark Arrived")}>Mark Arrived</Button>
                  ) : (
                    <Button onClick={() => begin("Complete Handover")}>Complete Handover</Button>
                  )}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {pending && (
                <>
                  <Button onClick={() => begin("Accept and Reserve")}>Accept and Reserve</Button>
                  <Button variant="outline" onClick={() => begin("Reject Request")}>
                    Reject Request
                  </Button>
                </>
              )}
              {active && r.arrivedAt == null && (
                <>
                  <Button variant="outline" onClick={() => begin("Release reservation")}>
                    Release reservation
                  </Button>
                  <Button variant="outline" onClick={() => begin("Cancel reservation")}>
                    Cancel reservation
                  </Button>
                </>
              )}
              {r.state === "completed" && r.restoredAt == null && (
                <Button onClick={() => begin("Restore occupied capacity")}>Restore occupied capacity</Button>
              )}
              <Button variant="outline" onClick={resources}>
                View Resource Details
              </Button>
              <Button variant="ghost" onClick={close}>
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
