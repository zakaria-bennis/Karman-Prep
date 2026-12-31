/*
 * What Private hours cost and carry when a family buys them (founder, 2026-12-30: any number of hours, "the
 * package prices added up", then a percent or a dollar amount off). Nothing here is typed in: the prices are
 * the packages' own (offer.ts), added up by the one function the Schedule's hours use too. Pure.
 */
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { hoursPriceCents } from "@/lib/schedule/hours-shared";

export type Pack = (typeof PRIVATE_PACKAGES)[number]["id"];
export type Off = { percent: number } | { cents: number } | null;
/** The most hours, and the most students, on one link. */
export const ORDER_HOURS_MAX = 100;
export const ORDER_STUDENTS_MAX = 4;
/** Stripe takes no less, and a free link is not a payment. */
const LEAST_CENTS = 100;

/** Before any discount, taken off, and due. Null when it leaves nothing to pay, or is not a number of hours. */
export function orderPrice(hours: number, off: Off) {
  if (!Number.isInteger(hours) || hours < 1 || hours > ORDER_HOURS_MAX) return null;
  const list = hoursPriceCents(hours);
  const cut = !off ? 0 : "percent" in off ? Math.round((list * off.percent) / 100) : off.cents;
  if (!Number.isInteger(cut) || cut < 0 || (off && cut === 0) || list - cut < LEAST_CENTS)
    return null;
  return { list, cut, due: list - cut };
}

/** The package an order counts as: its guarantee and its rules. 20 hours and up are Private 20's (founder,
 *  2026-12-30: 30 or 50 carry the same guarantee), for every student on it. */
export function packFor(hours: number): Pack {
  const fit = [...PRIVATE_PACKAGES].sort((a, b) => b.hours - a.hours).find((p) => hours >= p.hours);
  return (fit ?? PRIVATE_PACKAGES[0]).id;
}

/** Something shared out as evenly as whole numbers allow, the first getting what is left over. */
export function shares(whole: number, among: number): number[] {
  const each = Math.floor(whole / among);
  return Array.from({ length: among }, (_, i) => each + (i < whole % among ? 1 : 0));
}
