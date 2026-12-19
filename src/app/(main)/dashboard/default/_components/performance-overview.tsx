"use client";

import { useState } from "react";

import { Area, CartesianGrid, ComposedChart, Line, XAxis } from "recharts";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const chartData = [
  { time: "00:00", requests: 8, dispatched: 7, confirmed: 6 },
  { time: "01:00", requests: 6, dispatched: 5, confirmed: 4 },
  { time: "02:00", requests: 5, dispatched: 4, confirmed: 3 },
  { time: "03:00", requests: 4, dispatched: 4, confirmed: 3 },
  { time: "04:00", requests: 7, dispatched: 6, confirmed: 5 },
  { time: "05:00", requests: 10, dispatched: 8, confirmed: 7 },
  { time: "06:00", requests: 14, dispatched: 12, confirmed: 10 },
  { time: "07:00", requests: 22, dispatched: 19, confirmed: 17 },
  { time: "08:00", requests: 31, dispatched: 26, confirmed: 22 },
  { time: "09:00", requests: 38, dispatched: 32, confirmed: 28 },
  { time: "10:00", requests: 29, dispatched: 25, confirmed: 21 },
  { time: "11:00", requests: 24, dispatched: 21, confirmed: 18 },
  { time: "12:00", requests: 28, dispatched: 24, confirmed: 20 },
  { time: "13:00", requests: 32, dispatched: 28, confirmed: 25 },
  { time: "14:00", requests: 26, dispatched: 23, confirmed: 19 },
  { time: "15:00", requests: 21, dispatched: 18, confirmed: 16 },
  { time: "16:00", requests: 25, dispatched: 22, confirmed: 20 },
  { time: "17:00", requests: 35, dispatched: 31, confirmed: 27 },
  { time: "18:00", requests: 43, dispatched: 37, confirmed: 32 },
  { time: "19:00", requests: 39, dispatched: 34, confirmed: 30 },
  { time: "20:00", requests: 33, dispatched: 28, confirmed: 24 },
  { time: "21:00", requests: 27, dispatched: 23, confirmed: 20 },
  { time: "22:00", requests: 19, dispatched: 16, confirmed: 14 },
  { time: "23:00", requests: 12, dispatched: 10, confirmed: 9 },
];

const chartConfig = {
  requests: {
    label: "Emergency Requests",
    color: "var(--chart-1)",
  },
  dispatched: {
    label: "Ambulances Dispatched",
    color: "var(--chart-2)",
  },
  confirmed: {
    label: "Hospital Confirmations",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

export function PerformanceOverview() {
  const [range, setRange] = useState("24");

  const filteredData = chartData.slice(-Number(range));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="leading-none">Emergency Activity</CardTitle>

        <CardDescription>Hourly emergency coordination across Mumbai. Simulated 24-hour dataset.</CardDescription>

        <CardAction>
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="24">Full day</SelectItem>

              <SelectItem value="12">Final 12 hours</SelectItem>

              <SelectItem value="6">Final 6 hours</SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>

      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-auto h-80 w-full">
          <ComposedChart data={filteredData} margin={{ top: 0 }}>
            <defs>
              <linearGradient id="fillRequests" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-requests)" stopOpacity={0.36} />

                <stop offset="95%" stopColor="var(--color-requests)" stopOpacity={0.04} />
              </linearGradient>
            </defs>

            <CartesianGrid vertical={false} strokeOpacity={0.5} />

            <XAxis dataKey="time" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />

            <ChartTooltip cursor={false} content={<ChartTooltipContent className="w-60" indicator="line" />} />

            <ChartLegend verticalAlign="top" content={<ChartLegendContent className="mb-5 justify-end" />} />

            <Area
              dataKey="requests"
              type="monotone"
              fill="url(#fillRequests)"
              stroke="var(--color-requests)"
              strokeWidth={1.25}
              dot={false}
              fillOpacity={1}
            />

            <Line dataKey="dispatched" type="monotone" stroke="var(--color-dispatched)" strokeWidth={1.4} dot={false} />

            <Line dataKey="confirmed" type="monotone" stroke="var(--color-confirmed)" strokeWidth={1.2} dot={false} />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
