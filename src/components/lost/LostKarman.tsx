"use client";

// Karman, as lost as the student, over a missing page's words. Next.js loads a missing page's code on every route, so
// he is fetched only when the page is really shown; his place is kept for him until then.
import { Suspense, lazy, useEffect } from "react";
import { track } from "@/lib/analytics/client";

const Karman = lazy(() =>
  import("@/components/portal/karman/Karman").then((m) => ({ default: m.Karman }))
);

export default function LostKarman() {
  // which missing addresses people open (Admin, Growth)
  useEffect(() => track("missing_page"), []);
  return (
    <div className="sky-karman">
      <Suspense>
        <Karman feeling="confused" size={150} narrow={132} />
      </Suspense>
    </div>
  );
}
