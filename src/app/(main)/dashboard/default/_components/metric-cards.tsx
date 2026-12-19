"use client";
import { network } from "@/lib/goldenroute/network";
import { useGoldenRoute } from "@/stores/goldenroute/provider";

import { NetworkMetrics } from "../../_components/network-metrics";
export function MetricCards() {
  const s = useGoldenRoute((x) => x);
  return <NetworkMetrics stats={network(s).stats} />;
}
