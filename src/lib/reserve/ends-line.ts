/**
 * The reserved seat's line before paying (founder, 2026-12-17): a Practice or Pro plan the student
 * pays for ends once the seat is theirs, and any time left on it is not refunded. The same words as
 * the Cohort checkout and our own payment page (endsOnPaymentLine). Server only.
 *
 * A student reserving for themself is the account that reserved. A parent reserving is heard about
 * the connected student with the first name they typed; with no such student (not connected yet,
 * or two with that name), nothing is said, because which plan would end is not known before paying.
 */
import "server-only";
import { endsOnPaymentLine } from "@/lib/checkout/package-rules";
import { createAdminClient } from "@/lib/supabase/server";
import type { Reservation } from "./service";

type Seat = Pick<Reservation, "filled_by" | "student_first_name" | "details">;

/** The connected student of a parent account with this first name, if exactly one. */
async function childNamed(parentClerkId: string, firstName: string): Promise<string | null> {
  const db = createAdminClient();
  const { data: me } = await db
    .from("users")
    .select("id")
    .eq("clerk_id", parentClerkId)
    .maybeSingle();
  if (!me) return null;
  const { data, error } = await db
    .from("parent_student_links")
    .select("student:users!parent_student_links_student_user_id_fkey (clerk_id, first_name)")
    .eq("parent_user_id", (me as { id: string }).id);
  if (error) throw new Error("The connected students could not be read");
  type U = { clerk_id: string; first_name: string | null };
  const want = firstName.trim().toLowerCase();
  const matches = ((data ?? []) as { student: U | U[] | null }[])
    .map((l) => (Array.isArray(l.student) ? l.student[0] : l.student))
    .filter((s): s is U => !!s && s.first_name?.trim().toLowerCase() === want);
  return matches.length === 1 ? matches[0].clerk_id : null;
}

/** Null when no plan would end, or when it cannot be read (the payment still goes on). */
export async function seatEndsLine(seat: Seat): Promise<string | null> {
  const buyer = typeof seat.details?.buyer === "string" ? seat.details.buyer : null;
  if (!buyer) return null;
  try {
    if (seat.filled_by === "student") return await endsOnPaymentLine(buyer, "cohort");
    const name = seat.student_first_name?.trim();
    if (!name) return null;
    const child = await childNamed(buyer, name);
    return child ? await endsOnPaymentLine(child, "cohort", name) : null;
  } catch {
    return null;
  }
}
