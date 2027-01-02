import "server-only";
import { stripe } from "@/lib/integrations/stripe/client";
import type { SeatReceipt } from "@/lib/parent/view";

/** What a seat's card paid, newest first. Stripe's own page lists invoices only, and a deposit or a seat paid in full
 *  has none. */
export async function seatReceipts(customer: string): Promise<SeatReceipt[]> {
  const { data } = await stripe.charges.list({ customer, limit: 24 });
  return data
    .filter((c) => c.paid)
    .map((c) => ({
      id: c.id,
      at: new Date(c.created * 1000).toISOString(),
      cents: c.amount,
      url: c.receipt_url ?? null,
    }));
}
