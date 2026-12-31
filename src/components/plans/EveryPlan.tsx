"use client";
// Every plan, as the Pricing page shows them (founder, 2026-12-09: "take from that pricing page, not
// make your own"), on a card that slides over the page: the same cards (PlanCards.tsx), with the plan
// that fits named on its card and opened on its side, and a plan the account already has in place of
// its button. Each plan's own way on: its checkout, a seat, or the free call. Opened from the exam's
// ending and the plan-finder's last step. The plans come from the server (everyPlanData), so a price
// can never differ from the Pricing page's.
//   In the portal nothing is under the site's .ks, so the card brings the site's faces and its own
// frame (.kp-plans, plan-world.css); on the site (the plan-finder) the site's frame is already there.
import "@/components/site/deal/plan-colors.css";
import "@/components/site/deal/plan-cards.css";
import "@/components/site/deal/plan-world.css";
import { useEffect } from "react";
import PlanCards from "@/components/site/deal/PlanCards";
import type { PriceProps } from "@/components/site/deal/pricing-data";
import { hanken } from "@/components/site/hanken-font";
import { youngSerif } from "@/components/site/home/fonts";
import { planFace } from "./plan-font";
import { Sheet } from "./Sheet";

export function EveryPlan({
  plans,
  best,
  owned = null,
  open,
  onClose,
  onPick,
  portal = false,
}: {
  /** Every plan, worked out on the server (everyPlanData in pricing-data.ts). */
  plans: PriceProps;
  /** The plan that fits, named on its card. */
  best: string;
  /** The plan the account is on: its card says so instead of offering it again. */
  owned?: string | null;
  open: boolean;
  onClose: () => void;
  /** Where a plan's button goes, when the page has its own way on (the plan-finder: a call opens in
   *  its own pop-up, and an account comes first). Left out, the buttons are plain links. */
  onPick?: (id: string, href: string) => void;
  /** Over the portal, outside the site's frame. */
  portal?: boolean;
}) {
  useEffect(() => {
    // the plan names' face is here before the card is opened
    if (portal) void document.fonts?.load(`italic 1em ${planFace.style.fontFamily}`);
  }, [portal]);
  const { headline: _headline, ...cards } = plans;
  const body = <PlanCards {...cards} best={best} owned={owned} onPick={onPick} inSheet />;
  return (
    <Sheet open={open} onClose={onClose} title={plans.words.every} side>
      {portal ? (
        <div className={`kp-plans ${hanken.variable} ${youngSerif.variable} ${planFace.variable}`}>
          {body}
        </div>
      ) : (
        body
      )}
    </Sheet>
  );
}
