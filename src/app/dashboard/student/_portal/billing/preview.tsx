"use client";

/*
 * The design page for Karman's own billing page (founder, 2026-12-05): three designs to pick from,
 * shown inside the real portal with a made-up Practice plan. Only /dev/shell/billing sets this; the
 * live Settings page never does, so it keeps Stripe's page until he picks. When he has picked, the
 * chosen design is wired to billing-actions.ts and the other two, this file and the design page are
 * deleted.
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import { findStripePrice } from "@/lib/integrations/stripe/prices";
import { planPrice, type BillingView, type CancelReason } from "@/lib/portal/billing-model";

export type Design = "rows" | "pass" | "timeline";
/** Where the design page opens: the plan renewing, set to end, the cancel step, or the card form. */
export type Start = "page" | "ending" | "cancel" | "card";

const Ctx = createContext<{ design: Design; start: Start } | null>(null);

export function BillingPreview({
  design,
  start,
  children,
}: {
  design: Design;
  start: Start;
  children: ReactNode;
}) {
  return <Ctx.Provider value={{ design, start }}>{children}</Ctx.Provider>;
}

export const useBillingPreview = () => useContext(Ctx);

const RENEWS = "2027-01-04T12:00:00Z";
/** Practice by the month, from offer.ts, in cents. */
const CENTS = Math.round((findStripePrice("practice", "month")?.amount ?? 0) * 100);

/** A made-up student's Practice plan: three months paid, renewing on January 4. */
export const DEMO: BillingView = {
  planId: "practice",
  term: "month",
  price: planPrice("practice", "month"),
  status: "active",
  renewsOn: RENEWS,
  endsOn: null,
  card: { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 },
  receipts: [
    { id: "in_demo_3", at: "2026-12-04T12:00:00Z", cents: CENTS, url: null },
    { id: "in_demo_2", at: "2026-11-04T12:00:00Z", cents: CENTS, url: null },
    { id: "in_demo_1", at: "2026-10-04T12:00:00Z", cents: CENTS, url: null },
  ],
};

/** The cents the next payment takes, from offer.ts. */
export const nextCents = (view: BillingView) =>
  Math.round((findStripePrice(view.planId, view.term)?.amount ?? 0) * 100);

/** What each design moves through, the same for all three: nothing here reaches Stripe. */
export function useBillingDemo(start: Start) {
  const [ending, setEnding] = useState(start === "ending");
  const [step, setStep] = useState<"page" | "cancel" | "card">(
    start === "cancel" ? "cancel" : start === "card" ? "card" : "page"
  );
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState("");
  const [said, setSaid] = useState<{ tone: "done" | "problem" | "note"; text: string } | null>(
    null
  );
  const view: BillingView = ending ? { ...DEMO, renewsOn: null, endsOn: RENEWS } : DEMO;
  return {
    view,
    day: RENEWS,
    ending,
    step,
    reason,
    note,
    said,
    setReason,
    setNote,
    setSaid,
    open: (next: "page" | "cancel" | "card") => {
      setSaid(null);
      setStep(next);
    },
    /** The confirm: on a real account this calls actionCancelPlan with the reason and note. */
    cancel: (done: string, pickFirst: string) => {
      if (!reason) return setSaid({ tone: "problem", text: pickFirst });
      setEnding(true);
      setStep("page");
      setReason(null);
      setNote("");
      setSaid({ tone: "done", text: done });
    },
    /** On a real account this calls actionKeepPlan. */
    keep: (done: string | null) => {
      setEnding(false);
      setStep("page");
      setReason(null);
      setNote("");
      setSaid(done ? { tone: "done", text: done } : null);
    },
  };
}
export type BillingDemo = ReturnType<typeof useBillingDemo>;
