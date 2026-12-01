"use client";
// Billing's one action: set up the renewal in Stripe, or open Stripe's billing page once it is set.
import { openBilling, startRenewal } from "../admin-actions";
import { useAct } from "./useAct";
import { GO, QUIET } from "./btn";

export function BillingButton({ set }: { set: boolean }) {
  const { run, pending } = useAct();
  return (
    <button
      type="button"
      className={set ? QUIET : GO}
      disabled={pending}
      onClick={() => run(() => (set ? openBilling() : startRenewal()))}
    >
      {pending ? "Opening Stripe" : set ? "Manage billing in Stripe" : "Set up renewal"}
    </button>
  );
}
