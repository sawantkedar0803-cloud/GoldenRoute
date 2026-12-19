"use client";
import { useState } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { network } from "@/lib/goldenroute/network";
import { matches } from "@/lib/goldenroute/operations";
import { useGoldenRoute } from "@/stores/goldenroute/provider";

const fields = ["Emergency", "Ambulance", "Category", "Pickup", "Priority", "Destination / last site", "Status"];
function download(rows: string[][]) {
  const csv = [fields, ...rows]
    .map((row) => row.map((v) => `"${v.replace(/^([=+@-])/, "'$1").replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "emergencies.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function SubscriberOverview() {
  const [query, search] = useState("");
  const state = useGoldenRoute((s) => s);
  const rows = network(state)
    .cases.map(({ e, hospital, state }) => [
      e.id,
      e.ambulanceId,
      e.category,
      e.locality,
      e.priority,
      hospital?.name ?? "—",
      state,
    ])
    .filter((row) => matches(query, ...row));
  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Emergency records</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Input
            className="w-48"
            aria-label="Search emergencies"
            placeholder="Search emergencies"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <Button variant="outline" disabled={!rows.length} onClick={() => download(rows)}>
            Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              {fields.map((f) => (
                <TableHead key={f}>{f}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row[0]}>
                {row.map((v, i) => (
                  <TableCell key={fields[i]}>{v}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!rows.length && (
          <div className="py-4 text-sm">
            No matching records.{" "}
            <Link className="underline" href="/dashboard/control-room">
              Open Control Room
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
