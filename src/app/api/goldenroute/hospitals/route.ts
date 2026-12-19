import { createSnapshot, sampleEmergency } from "../../../../data/goldenroute/fixtures";
export function GET() {
  return Response.json({
    simulated: true,
    source: "Static fictional demo seed",
    snapshot: createSnapshot(),
    emergency: sampleEmergency(),
  });
}
