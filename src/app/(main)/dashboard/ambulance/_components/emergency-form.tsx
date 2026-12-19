import { useState } from "react";

import { ClipboardList, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createSnapshot, sampleEmergency } from "@/data/goldenroute/fixtures";
import { editDraft } from "@/data/goldenroute/scenario-seed";
import {
  categories,
  type EmergencyRequest,
  emergencySchema,
  facilities,
  groups,
  resources,
  specialists,
} from "@/lib/goldenroute/model";
import { useDraft, useGoldenRouteStore } from "@/stores/goldenroute/provider";

import { Check, Choice, readable, time } from "./controls";

const places = createSnapshot().hospitals.map((h) => ({
  name: h.locality,
  point: h.locality === "Kurla" ? sampleEmergency().pickup : h.coordinates,
}));
export function EmergencyForm({ reset, matched, locked }: { reset: () => void; matched: () => void; locked: boolean }) {
  const store = useGoldenRouteStore();
  const [draft, set] = useDraft();
  const [error, report] = useState("");
  const e = draft.request;
  function edit(patch: Partial<EmergencyRequest>) {
    report("");
    set(editDraft(draft, patch));
  }
  function submit() {
    if (!draft.confirmed) return report("Review and confirm the required resources.");
    if (e.locality !== "Map pickup" && !places.some((p) => p.name === e.locality))
      return report("Choose a listed locality or place a pin on the map.");
    const parsed = emergencySchema.safeParse({ ...e, crewConfirmed: draft.confirmed });
    if (!parsed.success) return report(parsed.error.issues[0].message);
    const actions = store.getState();
    if (
      actions.emergencies.some(
        (e) => e.id !== draft.request.id && e.ambulanceId === draft.request.ambulanceId && actions.results[e.id],
      )
    )
      return report("This ambulance already has an active emergency.");
    try {
      if (actions.emergencies.some((item) => item.id === e.id)) actions.updateEmergency(parsed.data);
      else actions.createEmergency(parsed.data);
      report("");
      set({ ...draft, dirty: false });
      matched();
    } catch {
      return report("Resolve the existing pre-alert before updating this case.");
    }
  }
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="size-4" />
          Emergency details
        </CardTitle>
        <CardDescription>
          {e.id} · Created {time(e.createdAt)} · Simulation
        </CardDescription>
      </CardHeader>
      <form
        className="flex flex-col gap-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          submit();
        }}
      >
        <CardContent>
          <FieldGroup className="gap-3">
            <fieldset disabled={locked} className="flex min-w-0 flex-col gap-3">
              <div className="grid grid-cols-[1fr_1.6fr] gap-2">
                <Choice
                  label="Ambulance"
                  options={[
                    ...new Set(["A01", "A02", "A03", ...store.getState().ambulances, draft.request.ambulanceId]),
                  ]}
                  value={e.ambulanceId}
                  change={(ambulanceId) => edit({ ambulanceId })}
                />
                <Field className="min-w-0 gap-1">
                  <FieldLabel htmlFor="pickup">Pickup locality</FieldLabel>
                  <Input
                    id="pickup"
                    type="search"
                    list="locations"
                    value={e.locality}
                    placeholder="Search Mumbai"
                    onChange={(ev) => {
                      const text = ev.target.value;
                      const place = places.find((p) => p.name.toLowerCase() === text.toLowerCase());
                      edit({ locality: place?.name ?? text, pickup: place?.point ?? e.pickup });
                    }}
                  />
                  <datalist id="locations">
                    {places.map((p) => (
                      <option key={p.name} value={p.name} />
                    ))}
                  </datalist>
                </Field>
              </div>
              <p className="text-muted-foreground text-xs">
                {e.locality === "Map pickup" || places.some((p) => p.name === e.locality)
                  ? `${e.pickup.latitude.toFixed(4)}° N · ${e.pickup.longitude.toFixed(4)}° E`
                  : "Choose a locality or click the map"}
              </p>
              <Choice
                label="Emergency category"
                options={categories}
                value={e.category}
                change={(category) => edit({ category })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Choice
                  label="Age group"
                  options={["child", "adult", "older", "unknown"] as const}
                  value={e.ageGroup}
                  change={(ageGroup) => edit({ ageGroup })}
                />
                <Choice
                  label="Crew priority"
                  options={["critical", "urgent", "standard"] as const}
                  value={e.priority}
                  change={(priority) => edit({ priority })}
                />
              </div>
              <FieldSet className="gap-2 border-t pt-3">
                <FieldLegend variant="label">Required resources</FieldLegend>
                <div className="grid grid-cols-2 gap-2">
                  {resources.map((k) => (
                    <Field key={k} className="gap-1">
                      <FieldLabel htmlFor={k}>{readable(k)}</FieldLabel>
                      <Input
                        id={k}
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={e.resources[k] ?? ""}
                        onChange={(ev) => {
                          const values = { ...e.resources };
                          if (ev.target.valueAsNumber) values[k] = ev.target.valueAsNumber;
                          else delete values[k];
                          edit({ resources: values });
                        }}
                      />
                    </Field>
                  ))}
                </div>
              </FieldSet>
              <details>
                <summary className="cursor-pointer text-sm font-medium">Specialists, facilities & blood</summary>
                <FieldGroup className="gap-3 pt-3">
                  <FieldSet>
                    <FieldLegend variant="label">Specialists</FieldLegend>
                    {specialists.map((k) => (
                      <Check
                        key={k}
                        label={readable(k)}
                        on={e.specialists.includes(k)}
                        change={(on) =>
                          edit({ specialists: on ? [...e.specialists, k] : e.specialists.filter((x) => x !== k) })
                        }
                      />
                    ))}
                  </FieldSet>
                  <FieldSet>
                    <FieldLegend variant="label">Facilities</FieldLegend>
                    {facilities.map((k) => (
                      <Check
                        key={k}
                        label={readable(k)}
                        on={e.facilities.includes(k)}
                        change={(on) =>
                          edit({ facilities: on ? [...e.facilities, k] : e.facilities.filter((x) => x !== k) })
                        }
                      />
                    ))}
                  </FieldSet>
                  <Choice
                    label="Explicit blood group"
                    value={e.blood ?? "None"}
                    options={["None", ...groups] as const}
                    change={(v) => edit({ blood: v === "None" ? undefined : v })}
                  />
                </FieldGroup>
              </details>
              <Check
                label="I have reviewed and confirmed the required resources."
                on={draft.confirmed}
                change={(confirmed) => {
                  set({ ...draft, confirmed, dirty: true });
                  report("");
                }}
              />
            </fieldset>
            {locked && (
              <p className="text-sm">
                This case is locked. Resolve active requests before editing, or reset after handover.
              </p>
            )}
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          <Button className="w-full" type="submit" disabled={locked || !draft.dirty}>
            <Search data-icon="inline-start" />
            Find Suitable Hospitals
          </Button>
          <Button type="button" variant="ghost" onClick={reset}>
            Reset Form
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
