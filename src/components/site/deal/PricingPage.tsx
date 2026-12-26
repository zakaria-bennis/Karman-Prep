// The Pricing page: one headline, and the plan cards under it (PlanCards.tsx), on the home page's world.
// /billing shows the same page to a signed-in account, opened on its side, under its current plan.
// Words and numbers arrive as props from pricing-data.ts. Styles: pricing.css (the page), plan-cards.css
// and plan-world.css (the cards).
import type { ReactNode } from "react";
import PlanCards from "./PlanCards";
import type { PriceProps } from "./pricing-data";

export default function PricingPage({
  headline,
  start,
  top,
  after,
  ...plans
}: PriceProps & {
  /** Where to open (/billing): which side, and one plan's term already picked. */
  start?: { side: "self" | "tutor"; plan?: string | null; term?: number };
  /** Shown between the headline and the switch (/billing: the plan the account already has). */
  top?: ReactNode;
  /** Shown under the cards (/pricing: a question to try, and the pages for students abroad). */
  after?: ReactNode;
}) {
  return (
    <section className="pg-hero pz" id="top">
      <div className="mist" aria-hidden="true" />
      <div className="pg-in">
        <h1>{headline}</h1>
        {top}
        <PlanCards {...plans} start={start} />
        {after}
      </div>
    </section>
  );
}
