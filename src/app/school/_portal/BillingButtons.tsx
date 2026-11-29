"use client";
// Billing's one action: set up the renewal in Stripe, or open Stripe's billing page once it is set.
import { openBilling, startRenewal } from "../admin-actions";
import { useAct } from "./useAct";
import s from "./school.module.css";

export function BillingButton({ set }: { set: boolean }) {
  const { run, pending } = useAct();
  return (
    <button
      type="button"
      className={set ? s.ghost : s.go}
      disabled={pending}
      onClick={() => run(() => (set ? openBilling() : startRenewal()))}
    >
      {pending ? "Opening Stripe" : set ? "Manage billing in Stripe" : "Set up renewal"}
    </button>
  );
}
