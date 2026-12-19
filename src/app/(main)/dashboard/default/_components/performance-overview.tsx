"use client";
import { Bar, BarChart, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { minute } from "@/lib/goldenroute/constants";
import { clock } from "@/lib/goldenroute/operations";
import { useGoldenRoute } from "@/stores/goldenroute/provider";
export function PerformanceOverview() {
  const history = useGoldenRoute((x) => x.history);
  const counts = new Map<number, number>();
  for (const e of history) {
    const key = Math.floor(e.at / minute) * minute;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const data = Array.from(counts, ([at, events]) => ({ at: clock(at).slice(0, 5), events }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Network activity</CardTitle>
        <CardDescription>{history.length} simulation events · Minutes with recorded activity (IST)</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length < 2 ? (
          <p className="text-muted-foreground py-10 text-center text-sm">
            Activity appears after events in two different simulation minutes.
          </p>
        ) : (
          <ChartContainer className="h-52 w-full" config={{ events: { label: "Events", color: "var(--chart-1)" } }}>
            <BarChart data={data}>
              <XAxis dataKey="at" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} width={30} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="events" maxBarSize={60} fill="var(--color-events)" radius={4} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
