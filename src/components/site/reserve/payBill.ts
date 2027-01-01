// The bill of our own checkout (PayStage.tsx), read from Stripe's session: its lines, a promotion code, and the next
// payment of a plan that renews. Pure.
import type { StripeCheckoutElementsSdk } from "@stripe/stripe-js";
import { formatPrice } from "@/lib/marketing/offer";

export type Actions = Extract<
  Awaited<ReturnType<StripeCheckoutElementsSdk["loadActions"]>>,
  { type: "success" }
>["actions"];
export type Session = ReturnType<Actions["getSession"]>;
/** The lines of the bill as Stripe holds them, in cents. */
export interface Bill {
  subtotal: number;
  discount: number;
  total: number;
  /** The promotion code that is on, and its "50" when it is a percentage. */
  code: string | null;
  off: number | null;
  /** A renewing plan: what the next payment will be. */
  next: number | null;
  /** How long the code lowers a renewing plan: for good, for some months, or the first payment only. */
  lasts: "forever" | number | null;
}
export function billOf(s: Session): Bill {
  const d = s.discountAmounts?.[0] ?? null;
  return {
    subtotal: s.total.subtotal.minorUnitsAmount,
    discount: s.total.discount.minorUnitsAmount,
    total: s.total.total.minorUnitsAmount,
    code: d ? (d.promotionCode ?? d.displayName) : null,
    off: d?.percentOff ?? null,
    next: s.recurring?.dueNext.total.minorUnitsAmount ?? null,
    lasts:
      d?.recurring?.type === "repeating"
        ? d.recurring.durationInMonths
        : (d?.recurring?.type ?? null),
  };
}
/** "$69", or "$34.50" when there are cents. */
export function money(cents: number): string {
  const n = cents / 100;
  return Number.isInteger(n) ? formatPrice(n) : `$${n.toFixed(2)}`;
}
