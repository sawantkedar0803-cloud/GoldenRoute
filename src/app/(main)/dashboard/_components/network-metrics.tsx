import { Activity, Ambulance, Hospital, TriangleAlert } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Network } from "@/lib/goldenroute/network";
export function NetworkMetrics({ stats: s }: { stats: Network["stats"] }) {
  const cards = [
    {
      label: "Active Emergencies",
      icon: Activity,
      value: s.active,
      hint: `${s.pending} pending requests · ${s.completed} completed`,
    },
    {
      label: "Ambulances Assigned",
      icon: Ambulance,
      value: s.assigned,
      hint: `${s.available} available · ${s.unassigned} unassigned cases`,
    },
    {
      label: "Hospitals Reporting Availability",
      icon: Hospital,
      value: `${s.reporting} / ${s.total}`,
      hint: `${s.verification} to verify · ${s.suspended} suspended`,
    },
    {
      label: "Cases Requiring Attention",
      icon: TriangleAlert,
      value: s.attention,
      hint: `${s.conflicts} ${s.conflicts === 1 ? "conflict" : "conflicts"} · ${s.manual} without matches`,
    },
  ];
  return (
    <div className="@container">
      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="gap-1 py-4">
            <CardHeader className="flex items-start justify-between gap-1 px-4">
              <CardDescription>{c.label}</CardDescription>
              <c.icon className="text-muted-foreground size-4 shrink-0" />
            </CardHeader>
            <CardContent className="mt-auto px-4">
              <CardTitle className="text-2xl tabular-nums">{c.value}</CardTitle>
              <p className="text-muted-foreground text-xs">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
