import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { EmergencyRequest } from "@/lib/goldenroute/model";
import type { Candidate } from "@/lib/goldenroute/recommendation";

export function readable(key: string) {
  if (key === "icu") return "ICU beds";
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (s) => s.toUpperCase());
}
export function requirements(e: EmergencyRequest) {
  return [
    ...Object.entries(e.resources).map(([k, n]) => `${readable(k)} × ${n}`),
    ...e.specialists.map(readable),
    ...e.facilities.map(readable),
    e.blood,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function time(ms: number) {
  return `${new Date(ms + 330 * 60000).toISOString().slice(11, 16)} IST`;
}
export function stateLabel(c: Candidate) {
  if (!c.rank && c.status === "ELIGIBLE") return "Unreachable";
  if (c.status === "INELIGIBLE") return "Requirements not met";
  return c.status === "VERIFICATION_REQUIRED" ? "Verification required" : "Eligible";
}
export function Choice<T extends string>({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: T;
  options: readonly T[];
  change: (v: T) => void;
}) {
  return (
    <Field className="min-w-0 gap-1">
      <FieldLabel className="flex-col items-start gap-1">
        {label}
        <NativeSelect className="w-full" aria-label={label} value={value} onChange={(e) => change(e.target.value as T)}>
          {options.map((o) => (
            <NativeSelectOption key={o} value={o}>
              {readable(o)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </FieldLabel>
    </Field>
  );
}
export function Check({ label, on, change }: { label: string; on: boolean; change: (v: boolean) => void }) {
  return (
    <FieldLabel className="min-h-7 cursor-pointer">
      <Checkbox checked={on} onCheckedChange={(v) => change(v === true)} />
      {label}
    </FieldLabel>
  );
}
export type Actions = {
  focus: (id: string) => void;
  inspect: (id: string) => void;
  select: (id: string) => void;
  selected?: string;
  focused?: string;
  locked: boolean;
};
