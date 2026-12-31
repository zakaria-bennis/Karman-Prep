import "server-only";
/*
 * What Reserve says before its form to an account that has nothing to reserve (founder's gap list, 2026-12-30): a
 * student who holds a seat, a seat whose bank payment is still on its way, and a tutor's or a teacher's account.
 */
import { holdsCohort } from "@/lib/checkout/cohort-now";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { createAdminClient } from "@/lib/supabase/server";
import { checkoutMade } from "./checkout-made";

/** The first name on this account's newest seat that was paid from a bank whose money has not arrived ("" when it
 *  has none), or null when there is no such seat. */
export async function seatOnItsWay(clerkId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("seat_reservations")
    .select("student_first_name, stripe_checkout_session_id")
    .eq("status", "started")
    .eq("details->>buyer", clerkId)
    .not("stripe_checkout_session_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`the seat could not be read: ${error.message}`);
  if (!data || (await checkoutMade(data)) !== "made") return null;
  return data.student_first_name?.trim() ?? "";
}

/** For a student: the card in place of the form, or null when they may reserve. */
export async function seatAlready(clerkId: string) {
  if ((await seatOnItsWay(clerkId)) !== null) return RESERVE.paying;
  return (await holdsCohort(clerkId)) ? RESERVE.have : null;
}

/** For a parent: the line over the form, since they may be here for another child. */
export async function parentPaying(clerkId: string): Promise<string | null> {
  const name = await seatOnItsWay(clerkId);
  return name === null ? null : RESERVE.paying.parent.replace("{name}", name || "your student");
}
