import "server-only";
/*
 * Private hours come before a Cohort seat (founder, 2026-12-29; package-rules.ts, rule 2): who a seat is
 * for, whether that student still has hours to use, and what the family reads in place of the payment.
 * Each function throws when the hours cannot be read; the steps that sell a seat then sell nothing.
 *
 * A parent's seat is checked against the connected students with the first name the parent typed. A
 * student who is not connected, or typed under another name, is not known until they take the seat: it is
 * then kept, and the founder is told (alertCohortOverPrivate).
 */
import { hoursText } from "@/lib/bookings/rules";
import { hoursToUse, type HoursToUse } from "@/lib/checkout/private-hours";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { createAdminClient } from "@/lib/supabase/server";
import { childrenNamed } from "./children";
import { isSeatParent } from "./pay-path";
import type { Reservation } from "./types";

const W = RESERVE.hoursFirst;

/** The card shown in place of the payment. */
export interface HoursFirst {
  headline: string;
  line: string;
  button: string;
  href: string;
}

/** "4 private hours", "1 private hour", "half an hour of private tutoring". */
function amount(hours: number): string {
  if (hours < 0.95) return Math.abs(hours - 0.5) < 0.05 ? W.half : W.underOne;
  const n = hoursText(hours);
  return n === "1" ? W.one : W.many.replace("{n}", n);
}

/** The words for hours still to use. `child` is the connected student a parent is reserving for. */
export function hoursFirstWords(
  { total, booked }: HoursToUse,
  child: { id: string; name: string } | null = null
): HoursFirst {
  const say = child ? W.parent : W.student;
  const free = total - booked;
  // under an hour is too short to book (60 minutes is the shortest session), so a person sorts it out
  const short = total < 0.95;
  const line = short
    ? say.short
    : free < 0.95
      ? say.booked.replace("{them}", hoursText(booked) === "1" ? W.itIs : W.theyAre)
      : booked > 0
        ? say.some.replace("{booked}", hoursText(booked))
        : say.free;
  const fill = (text: string) =>
    text.replaceAll("{name}", child?.name ?? "").replace("{hours}", amount(total));
  return {
    headline: fill(say.headline),
    line: fill(line),
    ...(short
      ? W.email
      : {
          button: W.button,
          href: child ? `/dashboard/parent?child=${child.id}&page=schedule` : W.studentHref,
        }),
  };
}

/** A student reserving for themself. Null when nothing is left to use. */
export async function ownHoursFirst(clerkId: string): Promise<HoursFirst | null> {
  const left = await hoursToUse(clerkId);
  return left && hoursFirstWords(left);
}

type Seat = Pick<Reservation, "filled_by" | "student_first_name" | "details">;

/** The seat's student, when the account that reserved it says who that is. Null when they have no hours
 *  to use, or cannot be known yet. `buyer`: false for a parent who came by the seat's own link, who is not
 *  told how many hours the student has. */
export async function seatHoursFirst(seat: Seat, buyer = true): Promise<HoursFirst | null> {
  const account = typeof seat.details?.buyer === "string" ? seat.details.buyer : null;
  if (!account) return null;
  const name = seat.student_first_name?.trim() ?? "";
  if (seat.filled_by === "student") {
    const own = await ownHoursFirst(account);
    return own && !buyer ? { ...W.byLink, line: W.byLink.line.replace("{name}", name) } : own;
  }
  for (const child of await childrenNamed(account, name)) {
    const left = await hoursToUse(child.clerkId);
    if (left)
      return buyer
        ? hoursFirstWords(left, { id: child.id, name })
        : { ...W.byLink, line: W.byLink.line.replace("{name}", name) };
  }
  return null;
}

/** Whether a payment page still open may take the payment: its seat is unpaid, and its student has no other
 *  seat and no hours to use (held.ts). Asked for the account that reserved it or the parent who came by the seat's own link, as the
 *  page is; false for anyone else, before any hours are read. False too when paying now ends a plan the page did not
 *  name (`told`, its line): bought in another tab meanwhile. Throws when it cannot be read. */
export async function stillPayable(
  reservationId: string,
  by: { clerkId: string | null; parentToken: string },
  told: string | null
): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("seat_reservations")
    .select("*")
    .eq("id", reservationId)
    .maybeSingle();
  if (error) throw new Error(`the seat could not be read: ${error.message}`);
  const seat = data as Reservation | null;
  if (seat?.status !== "started") return false;
  const buyer = seat.details?.buyer;
  if (buyer && buyer !== by.clerkId && !isSeatParent(seat, by.parentToken)) return false;
  const { seatStopped } = await import("./held");
  if (await seatStopped(seat)) return false;
  const { seatEndsLine } = await import("./ends-line");
  const ends = await seatEndsLine(seat);
  return !ends || ends === told;
}
