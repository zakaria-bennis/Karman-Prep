// What people read when a student's SAT date has moved past the one their access follows (access-date.ts):
// the student under My SAT, their tutor and the admin on Today. One place, so all three say the same. Pure,
// safe on the client.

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
}

/** Said to the student under their dates. `hours`: some of their Private hours are left, which keep Pro
 *  open by themselves. `tutor`: they have a tutor to ask (Private). */
export function proUntilLine(p: ProUntil & { hours: boolean; tutor: boolean }): string {
  const who = p.tutor ? "Your tutor or Karman" : "Karman";
  const day = satDay(p.until);
  if (p.hours)
    return `Your new date is saved. Pro stays open ${p.over ? "" : `until ${day}, and `}for as long as you have hours left. ${who} can keep it going after that.`;
  return p.over
    ? `Your new date is saved. Pro was open until ${day}. ${who} can open it again.`
    : `Your new date is saved. Pro stays open until ${day}. ${who} can keep it going.`;
}

/** The button a tutor or an admin presses. */
export const KEEP_PRO = "Keep Pro open";

/** Under the student's name, for the tutor and the admin. */
export const proUntilNote = (p: ProUntil) =>
  `Pro ${p.over ? "was" : "stays"} open until ${satDay(p.until)}`;
