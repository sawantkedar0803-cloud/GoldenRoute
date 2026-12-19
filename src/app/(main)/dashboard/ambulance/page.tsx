import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Ambulance Console | GoldenRoute AI",
};

export default function Page() {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Ambulance Console</CardTitle>
          <CardDescription>GoldenRoute AI</CardDescription>
        </CardHeader>

        <CardContent>
          <p className="text-muted-foreground text-sm">Module under development.</p>
        </CardContent>
      </Card>
    </div>
  );
}
