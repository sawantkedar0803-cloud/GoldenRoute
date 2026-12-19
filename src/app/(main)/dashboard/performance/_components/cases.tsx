import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { levels, names, type Row } from "@/lib/goldenroute/benchmark/evaluator";
import { generate } from "@/lib/goldenroute/benchmark/generator";
import type { Result } from "@/lib/goldenroute/benchmark/metrics";
import { matches } from "@/lib/goldenroute/operations";
import { recommend } from "@/lib/goldenroute/recommendation";

import { fmt, Grid, Trace } from "../../_components/experiment";

function difference(row: Row) {
  const a = row.choices[2].ready,
    b = row.choices[3].ready;
  return a == null || b == null ? null : a - b;
}
const filters: Record<string, (r: Row) => boolean> = {
  All: () => true,
  "Resource mismatches": (r) => r.choices.some((x) => x.mismatch),
  "Earlier readiness": (r) => (difference(r) ?? 0) > 0,
  "Equal readiness": (r) => difference(r) === 0,
  "Baseline wins under uncertainty": (r) =>
    r.trials.some((t) => t[2].value != null && t[3].value != null && t[2].value < t[3].value),
  "No eligible hospital": (r) => !r.choices[3].hospital,
  "Verification required": (r) => r.choices.some((x) => x.verify),
  "Traffic disruption": (r) => ["Peak", "Mixed", "Monsoon"].includes(r.condition),
};
export function Cases({ r }: { r: Result }) {
  const [q, search] = useState("");
  const [filter, set] = useState("All");
  const [page, go] = useState(0);
  const [item, open] = useState<Row>();
  const rows = r.rows.filter(
    (x) => filters[filter](x) && matches(q, x.id, x.locality, x.condition, x.requirements, x.category),
  );
  const input = item && generate(r.config, item.index).input;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Search cases"
          placeholder="Search cases"
          className="max-w-xs"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        <NativeSelect
          aria-label="Case filter"
          value={filter}
          onChange={(e) => {
            set(e.target.value);
            go(0);
          }}
        >
          {Object.keys(filters).map((x) => (
            <NativeSelectOption key={x}>{x}</NativeSelectOption>
          ))}
        </NativeSelect>
        {rows.length} cases
      </div>
      <Grid
        columns="Case|Pickup|Condition|Requirements|Nearest|Outcome|Eligible min|GoldenRoute|GR min|Δ min"
        rows={rows.slice(page * 12, page * 12 + 12).map((x) => [
          x.id,
          <Button key={x.id} variant="link" onClick={() => open(x)}>
            {x.id}
          </Button>,
          x.locality,
          x.condition,
          x.requirements,
          x.choices[0].hospital,
          x.choices[0].outcome,
          x.choices[2].ready,
          x.choices[3].hospital,
          x.choices[3].ready,
          difference(x),
        ])}
      />
      <div className="flex gap-2">
        <Button disabled={!page} variant="outline" onClick={() => go(page - 1)}>
          Previous
        </Button>
        <Button disabled={(page + 1) * 12 >= rows.length} variant="outline" onClick={() => go(page + 1)}>
          Next
        </Button>
      </div>
      <Dialog open={!!item} onOpenChange={() => open(undefined)}>
        <DialogContent className="max-h-[90dvh] overflow-auto text-sm sm:max-w-4xl [&>*]:min-w-0">
          {item && input && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {item.id} · {item.locality} · {item.condition}
                </DialogTitle>
                <DialogDescription>
                  {item.category} · {item.requirements} · {input.snapshot.settings.traffic} traffic · Closed corridors{" "}
                  {input.snapshot.settings.closed.join(", ") || "none"}
                </DialogDescription>
              </DialogHeader>
              <Grid
                columns="Strategy|Site|Outcome|Travel min|Ready min|Combined min"
                rows={item.choices.map((x, i) => [
                  names[i],
                  names[i],
                  x.hospital,
                  x.outcome,
                  x.travel,
                  x.ready,
                  fmt(item.trials[5][i].value),
                ])}
              />
              <p>
                Nearest eligible minus GoldenRoute · {fmt(item.choices[2].ready)} − {fmt(item.choices[3].ready)} ={" "}
                {fmt(difference(item))} min
              </p>
              <Grid
                columns="Realisation|Nearest eligible min|GoldenRoute min|GR regret min"
                rows={levels.map((l, i) => [
                  l,
                  l,
                  fmt(item.trials[i][2].value),
                  fmt(item.trials[i][3].value),
                  fmt(item.trials[i][3].regret),
                ])}
              />
              <Trace r={recommend(input)} emergency={input.emergency} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
