"use client";

import { type ReactNode, useState } from "react";

import { create } from "zustand";

import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { files } from "@/lib/goldenroute/benchmark/exports";
import type { Result } from "@/lib/goldenroute/benchmark/metrics";
import type { EmergencyRequest } from "@/lib/goldenroute/model";
import { candidates, type Recommendation, ranked } from "@/lib/goldenroute/recommendation";
export const useExperiment = create<{ result?: Result }>(() => ({}));
export const fmt = (x: number | null) => (x == null ? "N/A" : Number(x.toFixed(2)).toString());
export function Grid({ columns, rows }: { columns: string; rows: [string, ...ReactNode[]][] }) {
  const heads = columns.split("|");
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {heads.map((h) => (
            <TableHead key={h}>{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([id, ...cells]) => (
          <TableRow key={id}>
            {cells.map((x, i) => (
              <TableCell key={heads[i]}>{x ?? "N/A"}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
export function Export({ r }: { r: Result }) {
  const [key, set] = useState<keyof ReturnType<typeof files>>("cases.csv");
  return (
    <div className="flex flex-wrap gap-2">
      <NativeSelect aria-label="Export format" value={key} onChange={(e) => set(e.target.value as typeof key)}>
        {[
          "cases.csv",
          "summary.csv",
          "paired.csv",
          "conditions.csv",
          "sensitivity.csv",
          "stress.csv",
          "experiment.json",
        ].map((k) => (
          <NativeSelectOption key={k}>{k}</NativeSelectOption>
        ))}
      </NativeSelect>
      <Button
        variant="outline"
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([files(r)[key]], { type: key.endsWith("json") ? "application/json" : "text/csv;charset=utf-8" }),
          );
          a.download = key;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }}
      >
        Export Results
      </Button>
    </div>
  );
}
export function Trace({
  r,
  compact = false,
  emergency,
}: {
  r: Recommendation;
  compact?: boolean;
  emergency: EmergencyRequest;
}) {
  const all = candidates(r);
  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm">
      {!compact && (
        <>
          <p>
            {r.evaluated} evaluated · {r.ineligible.length} excluded · {r.verification.length} verify ·{" "}
            {r.unreachable.length} otherwise eligible but blocked · {ranked(r).length} ranked
          </p>
          <p>{r.primary?.selectionExplanation ?? r.guidance}</p>
          <p>Backups · {r.backups.map((x) => `${x.name} (${x.estimatedReadyMinutes} min)`).join(", ") || "None"}</p>
        </>
      )}
      <Grid
        columns="Hospital|Status|Report|Free requirements|Travel|Prep|Specialist|Ready (min)"
        rows={all.map((x) => [
          x.hospitalId,
          `${x.hospitalId} · ${x.name}`,
          x.rank ? `#${x.rank}` : [x.status, x.estimatedTravelMinutes == null && "Blocked"].filter(Boolean).join(" · "),
          x.freshness.status,
          (Object.keys(emergency.resources) as (keyof typeof emergency.resources)[])
            .map((k) => `${k} ${x.effectiveCapacity[k] ?? "?"}`)
            .join(", "),
          x.estimatedTravelMinutes,
          x.timing?.preparationMinutes ?? x.hospitalPreparationMinutes,
          x.mobilisation,
          x.estimatedReadyMinutes,
        ])}
      />
      {all
        .filter((x) => !x.rank)
        .map((x) => (
          <p className="text-muted-foreground" key={x.hospitalId}>
            {x.name} · {x.exclusionExplanation}
          </p>
        ))}
    </div>
  );
}
export function Stress({ rows }: { rows: Result["stress"] }) {
  return (
    <>
      <p className="text-muted-foreground text-sm">
        Local reservation conflict simulation · Sequential confirmations. Free counts after allocation, one release,
        handover and restoration.
      </p>
      <Grid
        columns="Order|Requests|ICU beds|Reserved|Blocked|Free|Negative|Duplicates|Released free|Occupied|After handover|Restored free"
        rows={rows.map((x) => [
          x.order + x.requests,
          x.order,
          x.requests,
          x.beds,
          x.success,
          x.blocked,
          x.final,
          x.negative,
          x.duplicates,
          x.released,
          x.occupied,
          x.occupiedFree,
          x.restored,
        ])}
      />
    </>
  );
}
export function Sensitivity({ r }: { r: Result }) {
  return (
    <>
      <p className="text-muted-foreground text-sm">
        Paired realised minutes · Nearest eligible vs GoldenRoute. Combined varies both estimates by up to 20%. Resource
        loss removes each eligible site with 10% probability.
      </p>
      <Grid
        columns="Condition|Pairs|Baseline mean|GR mean|Baseline median|GR median|Wins|Ties|Losses|Lost sites B / GR|Suboptimal GR|GR regret"
        rows={r.sensitivity.map((x) => [
          x.level,
          x.level,
          x.n,
          fmt(x.baseline),
          fmt(x.golden),
          fmt(x.medianBase),
          fmt(x.medianGolden),
          x.wins,
          x.ties,
          x.losses,
          `${x.baseLoss} / ${x.resourceLoss}`,
          x.suboptimal,
          fmt(x.regret),
        ])}
      />
    </>
  );
}
