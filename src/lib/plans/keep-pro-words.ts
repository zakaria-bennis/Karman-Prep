// What people read when a student's SAT date has moved past the one their access follows (access-date.ts):
// the student under My SAT, their tutor and the admin on Today. One place, so all three say the same. Pure,
// safe on the client.
import { SUPPORT } from "@/lib/tutor-parent/model";

/** A calendar day in a sentence, "June 5", read at noon so no time zone moves it. */
export const satDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
  });

export interface ProUntil {
  /** The date access follows (YYYY-MM-DD). */
  until: string;
  /** That day is over. */
  over: boolean;
  /** Some of their Private hours are not held yet, booked or not, which keep Pro open by themselves. */
  hours: boolean;
}

/** Said to the student under their dates. `tutor`: they have a tutor to ask (Private). */
export function proUntilLine(p: ProUntil & { tutor: boolean }): string {
  const who = p.tutor ? `Your tutor or ${SUPPORT}` : SUPPORT;
  const day = satDay(p.until);
  if (p.hours)
    return `Your new date is saved. Pro stays open ${p.over ? "" : `until ${day}, and `}for as long as you have hours booked or left to book. ${who} can keep it going after that.`;
  return p.over
    ? `Your new date is saved. Pro was open until ${day}. ${who} can open it again.`
    : `Your new date is saved. Pro stays open until ${day}. ${who} can keep it going.`;
}

/** The same to a parent, beside the student's plan. */
export function childProUntilLine(p: ProUntil & { tutor: boolean; date: string }, name: string) {
  const who = p.tutor ? `The tutor or ${SUPPORT}` : SUPPORT;
  const day = satDay(p.until);
  const open = p.hours
    ? `Pro stays open ${p.over ? "" : `until ${day}, and `}for as long as there are hours booked or left to book`
    : `Pro ${p.over ? "was" : "stays"} open until ${day}`;
  const then = p.over && !p.hours ? "can open it again" : "can keep it going until the new date";
  return `${name}'s SAT moved to ${satDay(p.date)}. ${open}. ${who} ${then}.`;
}

/** Said to a student with Private hours before they move a date: one move is theirs, a later one is asked
 *  about. `left`: that one move has not been made. */
export const moveRuleLine = (left: boolean): string =>
  left
    ? "You can move to a later SAT date once and Pro goes on until it. After that, your tutor or Karman support has to agree."
    : "You've moved to a later SAT date once. If you move again, your tutor or Karman support has to agree for Pro to go on until it.";

/** The button a tutor or an admin presses. */
export const KEEP_PRO = "Keep Pro open";

/** Under the student's name, for the tutor and the admin. */
export function proUntilNote(p: ProUntil): string {
  const day = satDay(p.until);
  if (p.hours)
    return p.over
      ? "Pro stays open while they have hours booked or left"
      : `Pro stays open until ${day}, and while they have hours booked or left`;
  return `Pro ${p.over ? "was" : "stays"} open until ${day}`;
}
