"use client";
// Billing's one action. Billing shows it from a school's first renewal: until then the price is agreed by hand.
// It is to set up the renewal in Stripe, or to open Stripe's billing page once it is set.
import { openBilling, startRenewal } from "../admin-actions";
import { Problem, useAct } from "./act";
import { GO, QUIET } from "./btn";

export function BillingButton({ set }: { set: boolean }) {
  const act = useAct();
  return (
    <>
      <button
        type="button"
        className={set ? QUIET : GO}
        aria-busy={act.pending || undefined}
        onClick={() => act.run(() => (set ? openBilling() : startRenewal()))}
      >
        {set ? "Open billing in Stripe" : "Set up renewal"}
      </button>
      <Problem of={act} />
    </>
  );
}
