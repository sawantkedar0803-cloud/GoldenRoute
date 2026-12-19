"use client";
import { useState } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { APP_CONFIG } from "@/config/app-config";
import { loadNetworkDemo } from "@/stores/goldenroute/network-demo";
import { useDraft, useGoldenRouteStore } from "@/stores/goldenroute/provider";
export function Introduction() {
  const [modal, set] = useState("");
  const store = useGoldenRouteStore();
  const [, draft] = useDraft();
  return (
    <section className="flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-xl">
        <h1 className="text-xl font-semibold tracking-tight">GoldenRoute AI</h1>
        <p className="text-sm font-medium">{APP_CONFIG.tagline}</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Explore how ambulance crews, hospitals and dispatchers coordinate in Mumbai. Academic simulation with
          fictional hospital data.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => set("Load Network Demo")}>Load Network Demo</Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard/ambulance?new=1">Start New Emergency</Link>
        </Button>
        <Button variant="ghost" onClick={() => set("How to demo")}>
          How to demo
        </Button>
      </div>
      <Dialog open={!!modal} onOpenChange={() => set("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{modal}</DialogTitle>
            <DialogDescription>
              {modal === "Load Network Demo"
                ? "Replace this tab’s simulation, including existing drafts and history, with eight fictional cases and prior hospital decisions?"
                : "This academic prototype uses local allocations and estimated travel. External maps may provide road geometry. Crews retain decision authority. No clinical validation or real dispatch."}
            </DialogDescription>
          </DialogHeader>
          {modal === "Load Network Demo" ? (
            <Button
              onClick={() => {
                loadNetworkDemo(store);
                draft({ request: store.getState().emergencies[0], scenario: 0, dirty: false, confirmed: true });
                set("");
              }}
            >
              Confirm
            </Button>
          ) : (
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
              <li>Load Network Demo and inspect the Control Room alerts.</li>
              <li>In Ambulance Console choose Kurla ICU. Confirm replacement to start a separate exercise.</li>
              <li>Review requirements, match hospitals, select Lifecrest and send a pre-alert.</li>
              <li>Review and reserve in Hospital Dashboard, then return to the ambulance.</li>
              <li>Run Benchmark Experiment in Simulation Lab and open View Results.</li>
            </ol>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
