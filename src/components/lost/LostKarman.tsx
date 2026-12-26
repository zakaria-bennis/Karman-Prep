"use client";

// Karman, as lost as the student, over a missing page's words. Next.js loads a missing page's code on every route, so
// he is fetched only when the page is really shown; his place is kept for him until then.
import { Suspense, lazy } from "react";

const Karman = lazy(() =>
  import("@/components/portal/karman/Karman").then((m) => ({ default: m.Karman }))
);

export default function LostKarman() {
  return (
    <div className="sky-karman">
      <Suspense>
        <Karman feeling="confused" size={150} narrow={132} />
      </Suspense>
    </div>
  );
}
