// A status's words against the next session as it stands now, with the day its homework is due (status.ts). Pure.
import { dayKeyIn } from "@/lib/daily-ten/day";
import { zoneFor } from "@/lib/mail/session-at";
import { asNextStands, dueIn, withDue } from "./status";
import { dueFor } from "./tasks";

type Next = { start: string; end: string } | null;
type Of = { zone: string; zoneNamed?: boolean; tutorZone: string };

/** Said when the next session in the words isn't as it stands: the words on the page are then put right. */
export const NEXT_CHANGED =
  "Nothing was sent: the next session didn't match your Schedule. The status is updated. Check it and press Send again.";

/** The tutor's own words as they stand today: the next session as it is now, and the homework due on the day they say,
 *  unless it has passed or was the day of a next session that is no more. */
export function ownWords(
  text: string,
  next: Next,
  of: Of,
  now = Date.now()
): { text: string; due: string } {
  const today = dayKeyIn(new Date(now), zoneFor(of.tutorZone).timeZone);
  const then = dueFor(next?.start ?? null, now, of.tutorZone);
  const said = dueIn(text, today);
  const due = said && said > today ? said : then;
  const stands = asNextStands(text, next, { ...of, due, then, today });
  return { text: withDue(stands.text, stands.due), due: stands.due };
}

/** The words about to be sent, put right when the next session in them is no more. Null when they hold. `due`: the day
 *  the homework is about to be set for. */
export function changedNext(
  text: string,
  next: Next,
  of: Of & { due?: string },
  now = Date.now()
): { text: string; due: string } | null {
  const today = dayKeyIn(new Date(now), zoneFor(of.tutorZone).timeZone);
  const then = dueFor(next?.start ?? null, now, of.tutorZone);
  const right = asNextStands(text, next, {
    ...of,
    ...{ due: of.due ?? dueIn(text, today) ?? then, then, today },
  });
  return right.text === text ? null : right;
}
