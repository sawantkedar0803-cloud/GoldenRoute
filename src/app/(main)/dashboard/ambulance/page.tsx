import { AmbulanceConsole } from "./_components/ambulance-console";

export const metadata = { title: "Ambulance Console | GoldenRoute AI" };

import { Suspense } from "react";
export default function Page() {
  return (
    <Suspense>
      <AmbulanceConsole />
    </Suspense>
  );
}
