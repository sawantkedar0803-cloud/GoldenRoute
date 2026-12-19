import { useState } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { effectiveCapacity } from "@/lib/goldenroute/eligibility";
import { facilities, groups, type Hospital, hospitalSchema, resources, specialists } from "@/lib/goldenroute/model";
import { human, labels, requests } from "@/lib/goldenroute/operations";
import { useGoldenRoute, useGoldenRouteStore } from "@/stores/goldenroute/provider";

const states = ["available", "unavailable", "unknown"] as const;
function NumberBox({ name, value, edit }: { name: string; value?: number | null; edit: (n: number) => void }) {
  return (
    <Input
      type="number"
      aria-label={name}
      min="0"
      step="1"
      className="w-24"
      placeholder="Unknown"
      value={value != null && Number.isFinite(value) ? value : ""}
      onChange={(e) => edit(e.target.valueAsNumber)}
    />
  );
}
function Select<T extends string>({
  name,
  choices,
  value,
  edit,
}: {
  name: string;
  choices: readonly T[];
  value: T;
  edit: (v: T) => void;
}) {
  return (
    <NativeSelect aria-label={name} value={value} onChange={(e) => edit(e.target.value as T)}>
      {choices.map((k) => (
        <NativeSelectOption key={k} value={k}>
          {human(k)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
export function ResourceManager({
  hospital,
  mark,
  readOnly = false,
}: {
  hospital: Hospital;
  mark: (v: boolean) => void;
  readOnly?: boolean;
}) {
  const [draft, set] = useState<Hospital>();
  const [error, report] = useState("");
  const h = draft ?? hospital;
  const store = useGoldenRouteStore();
  const s = useGoldenRoute((v) => v.snapshot);
  const held = requests(s, h.id);
  const free = effectiveCapacity(h, s);
  function edit(patch: Partial<Hospital>) {
    set({ ...h, ...patch });
    mark(true);
    report("");
  }
  function clear() {
    set(undefined);
    mark(false);
    report("");
  }
  function save() {
    const parsed = hospitalSchema.safeParse(h);
    if (!parsed.success)
      return report(
        "Check " +
          parsed.error.issues[0].path.join(" ") +
          ". Enter whole non-negative values. Availability cannot exceed total.",
      );
    if (specialists.some((k) => h.specialists[k].status === "onCall" && h.specialists[k].minutes == null))
      return report("Enter mobilisation time for each on-call specialist.");
    const {
      capacity,
      specialists: staff,
      facilities: equipment,
      blood,
      preparation,
      open,
      suspended,
      workload,
      connected,
    } = parsed.data;
    const patch = {
      capacity,
      specialists: staff,
      facilities: equipment,
      blood,
      preparation,
      open,
      suspended,
      workload,
      connected,
    };
    for (const key of Object.keys(patch) as (keyof typeof patch)[])
      if (JSON.stringify(patch[key]) === JSON.stringify(hospital[key])) Reflect.deleteProperty(patch, key);
    if (Object.keys(patch).length) store.getState().updateHospitalResources(h.id, patch);
    clear();
    toast.success("Report saved. Verify the full report before accepting new requests.");
  }
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{h.name} · Resources</CardTitle>
        <CardDescription>
          Reported availability includes local holds and simulated handovers. Free capacity subtracts each once. Partial
          edits require full verification.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!readOnly && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Button disabled={!draft} onClick={save}>
              Save Changes
            </Button>
            <Button variant="outline" disabled={!draft} onClick={clear}>
              Cancel
            </Button>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
          </div>
        )}
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-4 text-sm">
          <Table>
            <TableHeader>
              <TableRow>
                {["Capacity", "Total", "Reported", "Reserved", "Occupied / unavailable", "Free"].map((t) => (
                  <TableHead key={t}>{t}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {resources.map((k) => {
                const cap = h.capacity[k];
                const reserved = held
                  .filter((r) => r.state === "confirmed")
                  .reduce((sum, r) => sum + (r.resources[k] ?? 0), 0);
                const occupied = held
                  .filter((r) => r.state === "completed" && r.restoredAt == null)
                  .reduce((sum, r) => sum + (r.resources[k] ?? 0), 0);
                const conflict = reserved + occupied > (cap.available ?? 0);
                return (
                  <TableRow key={k}>
                    <TableCell>
                      {labels[k]}
                      {conflict && <p className="text-destructive">Commitments exceed report</p>}
                    </TableCell>
                    {(["total", "available"] as const).map((field) => (
                      <TableCell key={field}>
                        <NumberBox
                          name={`${labels[k]} ${field}`}
                          value={cap[field]}
                          edit={(v) => edit({ capacity: { ...h.capacity, [k]: { ...cap, [field]: v } } })}
                        />
                      </TableCell>
                    ))}
                    <TableCell>{reserved}</TableCell>
                    <TableCell>
                      {cap.available != null && Number.isFinite(cap.total - cap.available)
                        ? Math.max(0, cap.total - cap.available) + occupied
                        : "Unknown"}
                    </TableCell>
                    <TableCell>{Number.isFinite(free[k]) ? free[k] : "Unknown"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <FieldGroup className="flex-row flex-wrap items-end gap-4">
            <Field className="w-auto gap-1">
              <FieldLabel>Preparation (min)</FieldLabel>
              <NumberBox
                name="Preparation minutes"
                value={h.preparation}
                edit={(preparation) => edit({ preparation })}
              />
            </Field>
            <Field className="w-auto gap-1">
              <FieldLabel>Workload</FieldLabel>
              <Select
                name="Workload"
                choices={["low", "medium", "high"] as const}
                value={h.workload}
                edit={(workload) => edit({ workload })}
              />
            </Field>
            {(["open", "suspended", "connected"] as const).map((k) => (
              <FieldLabel key={k} className="min-h-8">
                <Checkbox checked={h[k]} disabled={readOnly} onCheckedChange={(v) => edit({ [k]: v === true })} />
                {{ open: "Department open", suspended: "Suspend intake", connected: "Feed connected" }[k]}
              </FieldLabel>
            ))}
          </FieldGroup>
          <details open={readOnly}>
            <summary className="cursor-pointer border-t py-3 font-medium">Specialists</summary>
            {specialists.map((k) => {
              const spec = h.specialists[k];
              const update = (value: Partial<typeof spec>) =>
                edit({ specialists: { ...h.specialists, [k]: { ...spec, ...value } } });
              return (
                <div key={k} className="flex flex-wrap items-center gap-3 border-t py-2">
                  <span className="min-w-36">{human(k)}</span>
                  <Select
                    name={human(k)}
                    choices={[...states, "onCall"] as const}
                    value={spec.status}
                    edit={(status) =>
                      update({ status, confirmed: status === "available", minutes: status === "onCall" ? null : 0 })
                    }
                  />
                  {spec.status === "onCall" && (
                    <>
                      <NumberBox
                        name={`${human(k)} minutes`}
                        value={spec.minutes}
                        edit={(minutes) => update({ minutes })}
                      />{" "}
                      min{" "}
                      <FieldLabel>
                        <Checkbox
                          checked={spec.confirmed}
                          disabled={readOnly}
                          onCheckedChange={(v) => update({ confirmed: v === true })}
                        />
                        Confirmed
                      </FieldLabel>
                    </>
                  )}
                </div>
              );
            })}
          </details>
          <details open={readOnly}>
            <summary className="cursor-pointer border-t py-3 font-medium">Medical facilities</summary>
            {facilities.map((k) => {
              const f = h.facilities[k];
              return (
                <div key={k} className="flex flex-wrap items-center gap-3 border-t py-2">
                  <span className="min-w-36">{human(k)}</span>
                  <FieldLabel>
                    <Checkbox
                      disabled={readOnly}
                      checked={f.installed}
                      onCheckedChange={(v) =>
                        edit({
                          facilities: {
                            ...h.facilities,
                            [k]: { installed: v === true, status: v ? "unknown" : "unavailable" },
                          },
                        })
                      }
                    />
                    Installed
                  </FieldLabel>
                  {f.installed && (
                    <Select
                      name={human(k)}
                      choices={states}
                      value={f.status}
                      edit={(status) => edit({ facilities: { ...h.facilities, [k]: { ...f, status } } })}
                    />
                  )}
                </div>
              );
            })}
          </details>
          <details open={readOnly}>
            <summary className="cursor-pointer border-t py-3 font-medium">Blood availability</summary>
            <div className="flex flex-wrap gap-3">
              {groups.map((k) => (
                <Field key={k} className="w-auto gap-1">
                  <FieldLabel>{k}</FieldLabel>
                  <Select
                    name={k}
                    choices={states}
                    value={h.blood[k]}
                    edit={(v) => edit({ blood: { ...h.blood, [k]: v } })}
                  />
                </Field>
              ))}
            </div>
          </details>
        </fieldset>
      </CardContent>
    </Card>
  );
}
