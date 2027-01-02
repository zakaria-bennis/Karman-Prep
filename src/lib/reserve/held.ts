import "server-only";
/*
 * One seat for each student (2027-01-01: a parent went through Reserve twice for the same child and paid the
 * deposit twice, and nothing said so). Asked wherever a seat is named, opened or paid: the student's own account
 * says whether a seat was bought, and so do the other seats this account paid for under the same first name, for
 * a student who is not connected yet. Throws when it cannot be read; the steps that sell a seat then sell nothing.
 */
import { boughtCohort, programEnded } from "@/lib/checkout/cohort-now";
import { centralDay } from "@/lib/dates/test-day";
import { sameStudent, toldApart } from "./same-name";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { createAdminClient } from "@/lib/supabase/server";
import { childrenNamed } from "./children";
import { seatHoursFirst, type HoursFirst } from "./hours-first";
import type { Reservation } from "./types";

type Seat = Pick<Reservation, "filled_by" | "student_first_name" | "details"> & { id?: string };

/** Another seat the same account has paid for under this first name, in a cohort that has not ended. */
export async function otherSeatPaid(seat: Seat, now = new Date()): Promise<boolean> {
  const account = typeof seat.details?.buyer === "string" ? seat.details.buyer : null;
  if (!account) return false;
  const { data, error } = await createAdminClient()
    .from("seat_reservations")
    .select("id, student_first_name, program_id")
    .eq("details->>buyer", account)
    .in("status", ["paid", "placed"]);
  if (error) throw new Error(`the account's seats could not be read: ${error.message}`);
  const today = centralDay(now);
  type Row = Pick<Reservation, "id" | "student_first_name" | "program_id">;
  return ((data ?? []) as Row[]).some(
    (r) =>
      r.id !== seat.id &&
      sameStudent(r.student_first_name, seat.student_first_name) &&
      !toldApart(r.student_first_name, seat.student_first_name) &&
      !programEnded(r.program_id, today)
  );
}

/** Why this seat is not sold, as the card in place of its payment: its student has one, or has Private hours to use
 *  first (hours-first.ts). Null when it can be paid. `buyer`: false for a parent on the seat's own link. */
export async function seatStopped(seat: Seat, buyer = true): Promise<HoursFirst | null> {
  const account = typeof seat.details?.buyer === "string" ? seat.details.buyer : null;
  if (!account) return null;
  const name = seat.student_first_name?.trim() ?? "";
  if (seat.filled_by === "student") {
    if (await boughtCohort(account))
      return buyer ? RESERVE.have : named(RESERVE.haveOne.byLink, name);
  } else {
    let held = await otherSeatPaid(seat);
    for (const child of held ? [] : await childrenNamed(account, name))
      held = held || (!toldApart(child.firstName, name) && (await boughtCohort(child.clerkId)));
    if (held) return named(RESERVE.haveOne.parent, name);
  }
  return seatHoursFirst(seat, buyer);
}

const named = (card: HoursFirst, name: string): HoursFirst => ({
  ...card,
  headline: card.headline.replaceAll("{name}", name),
  line: card.line.replaceAll("{name}", name),
});
