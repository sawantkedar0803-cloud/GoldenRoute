import { Activity, Ambulance, Building2, Clock3 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function MetricCards() {
  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:shadow-xs xl:grid-cols-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
              <Activity className="size-4" />
            </div>
          </CardTitle>

          <CardDescription>Active Emergencies</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-3xl leading-none font-medium tracking-tight tabular-nums">08</div>

            <Badge variant="destructive">3 Critical</Badge>
          </div>

          <p className="text-muted-foreground text-sm">Emergencies currently in progress</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
              <Ambulance className="size-4" />
            </div>
          </CardTitle>

          <CardDescription>Available Ambulances</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-3xl leading-none font-medium tracking-tight tabular-nums">24</div>

            <Badge>32 Total</Badge>
          </div>

          <p className="text-muted-foreground text-sm">Ready for emergency dispatch</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
              <Building2 className="size-4" />
            </div>
          </CardTitle>

          <CardDescription>Connected Hospitals</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-3xl leading-none font-medium tracking-tight tabular-nums">20</div>

            <Badge>16 Updated</Badge>
          </div>

          <p className="text-muted-foreground text-sm">Hospitals across Mumbai</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
              <Clock3 className="size-4" />
            </div>
          </CardTitle>

          <CardDescription>Average Travel Time</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-3xl leading-none font-medium tracking-tight tabular-nums">12 min</div>

            <Badge variant="secondary">Simulated</Badge>
          </div>

          <p className="text-muted-foreground text-sm">Estimated hospital travel time</p>
        </CardContent>
      </Card>
    </div>
  );
}
