import "server-only";
// Writes the checkout just opened onto its reservation, while the seat is still unpaid. Paid in another
// tab while this one was opening, the seat keeps the checkout that paid for it, and this one is closed.
import { stripe } from "@/lib/integrations/stripe/client";
import { createAdminClient } from "@/lib/supabase/server";

export async function keepCheckout(
  reservationId: string,
  sessionId: string,
  chosen: { program_id: string; payment_option: string; stripe_customer_id: string }
): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("seat_reservations")
    .update({
      ...chosen,
      stripe_checkout_session_id: sessionId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", reservationId)
    .eq("status", "started")
    .select("id");
  if (error) throw error;
  if (data?.length) return true;
  await stripe.checkout.sessions.expire(sessionId).catch(() => null);
  return false;
}
