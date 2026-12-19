import type { Metadata } from "next";

import { Introduction } from "./_components/introduction";
import { MetricCards } from "./_components/metric-cards";
import { PerformanceOverview } from "./_components/performance-overview";
import { SubscriberOverview } from "./_components/subscriber-overview";

export const metadata: Metadata = {
  title: "Overview | GoldenRoute AI",
  description: "Monitor emergency response, ambulance activity and hospital readiness across Mumbai.",
};

export default function Page() {
  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <Introduction />
      <MetricCards />
      <PerformanceOverview />
      <SubscriberOverview />
    </div>
  );
}
