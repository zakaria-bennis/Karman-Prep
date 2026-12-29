/**
 * The reserved seat's line before paying (founder, 2026-12-17): a Pro plan the student
 * pays for ends once the seat is theirs, and any time left on it is not refunded. The same words as
 * the Cohort checkout and our own payment page (endsOnPaymentLine). Server only.
 *
 * When the plan ends: a student reserving for themself takes the seat the moment it is paid
 * (service.ts attachBuyer), so "once this is paid". A parent's seat goes to the student only when
 * they open their own link (claimReservation, which ends the plan), so the line says that.
 * - A parent with one connected student of the first name they typed hears that student's plan.
 * - Any other parent (student not connected yet, two of that name, or none bills) hears the same
 *   conditional line, which never says whether the student has a plan (the wording is the
 *   orchestrator's, review of PR 406, 2026-12-17).
 * - A seat held with the deposit opens two weeks before its first class, and the plan stays on until
 *   then (founder, 2026-12-28): both are said, in place of the lines above (deposit-line.ts).
 */
import "server-only";
import { depositLine } from "@/lib/checkout/deposit-line";
import { endsOnPaymentLine } from "@/lib/checkout/package-rules";
import { plainName } from "@/lib/marketing/lead-rules";
import { getPlan } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/server";
import type { Reservation } from "./service";
import type { StudentHas } from "./types";

type Seat = Pick<
  Reservation,
  "filled_by" | "student_first_name" | "details" | "payment_option" | "program_id"
>;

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
  const same = (n: string | null) =>
    plainName(n ?? "")
      .trim()
      .toLowerCase();
  const want = same(firstName);
  const matches = ((data ?? []) as { student: U | U[] | null }[])
    .map((l) => (Array.isArray(l.student) ? l.student[0] : l.student))
    .filter((s): s is U => !!s && same(s.first_name) === want);
  return matches.length === 1 ? matches[0].clerk_id : null;
}

/** The conditional line a parent hears when the student's plans cannot be named. */
export function ifPlanLine(firstName: string | null): string {
  const name = firstName?.trim();
  return name
    ? `If ${name} already has a Pro plan, it ends when ${name} opens their own link. Any time left on it isn't refunded.`
    : "If your student already has a Pro plan, it ends when they open their own link. Any time left on it isn't refunded.";
}

/** The plan the seat's student has today, for the page after a deposit. Told only to the account that
 *  reserved it: a student about their own, a parent about a connected student. Everyone else, and a plan
 *  that cannot be read, is "unknown". */
export async function seatStudentPlan(
  seat: Pick<Seat, "filled_by" | "student_first_name" | "details">,
  viewer: string | null
): Promise<StudentHas> {
  if (!viewer || seat.details?.buyer !== viewer) return "unknown";
  try {
    const student =
      seat.filled_by === "student"
        ? viewer
        : await childNamed(viewer, seat.student_first_name?.trim() ?? "");
    if (!student) return "unknown";
    const plan = await getPlan(student, undefined, undefined, {});
    return plan.planId === "free" ? "free" : "pro";
  } catch (e) {
    console.error("[reserve] the student's plan could not be read", e);
    return "unknown";
  }
}

/** Null only for a student paying in full whose own plans show none would end (or cannot be read: the payment
 *  still goes on). A parent always hears a line. */
export async function seatEndsLine(seat: Seat): Promise<string | null> {
  const buyer = typeof seat.details?.buyer === "string" ? seat.details.buyer : null;
  const name = seat.student_first_name?.trim() || null;
  if (seat.payment_option === "installments") {
    const parent = seat.filled_by !== "student";
    const student = !parent
      ? buyer
      : buyer && name
        ? await childNamed(buyer, name).catch(() => null)
        : null;
    const line = await depositLine({
      programId: seat.program_id,
      student,
      ...(parent ? { name, unsure: true } : {}),
    });
    if (line) return line;
  }
  if (seat.filled_by === "student") {
    if (!buyer) return null;
    return endsOnPaymentLine(buyer, "cohort").catch(() => null);
  }
  try {
    const child = buyer && name ? await childNamed(buyer, name) : null;
    const exact = child
      ? await endsOnPaymentLine(child, "cohort", name, `when ${name} opens their own link`)
      : null;
    // a connected student with no plan billing hears the conditional line too, so whether the
    // line names a plan never says more than the parent can already see
    return exact ?? ifPlanLine(name);
  } catch {
    return ifPlanLine(name);
  }
}
