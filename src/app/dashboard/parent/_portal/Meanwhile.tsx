"use client";

// The plan card of a parent who pays, while its card and receipts are on the way (OwnBilling's fallback). On a phone
// it holds their place with empty glass as tall as they will be: the plain card stood there for a second and was then
// taken away for another one under the parent's thumb (2027-01-02). Not here after a while, or not coming at all, the
// plain card shows, with its payments and the way to the bill. A desktop shows the plain card from the start.
import { useEffect, useState, type ReactNode } from "react";
import { glass } from "@/components/portal-kit/kit";
import styles from "./styles";

const LATE = 4000;

export function Meanwhile({ receipts, children }: { receipts: number; children: ReactNode }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), LATE);
    return () => window.clearTimeout(t);
  }, []);
  // on a 390 phone: the plan, its card, the receipts (a row each), the way to cancel
  const heights = [209, 97, ...(receipts ? [37 + 60 * receipts] : []), 64];
  return (
    <div className={styles.meanwhile} data-late={late || undefined}>
      <div>{children}</div>
      <div className={styles.openingPage} aria-hidden="true">
        {heights.map((height, i) => (
          <i key={i} className={glass} style={{ height }} />
        ))}
      </div>
    </div>
  );
}
