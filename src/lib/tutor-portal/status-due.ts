// A status's words against the next session, when that isn't the one they were written for any more. Pure.
import { dayKeyIn } from "@/lib/daily-ten/day";
import { zoneFor } from "@/lib/mail/session-at";
import { dayWords, dueIn, NEXT, nextSentence, whenWords, withDue, withNext } from "./status";
import { dueFor } from "./tasks";
import type { NextSession } from "./types";

/** After `changed`, when a Send was stopped by it. */
export const CHECK = "Check your words, then press Send again.";

const same = (a: NextSession | null, b: NextSession | null) =>
  a === b ||
  (!!a &&
    !!b &&
    a.id === b.id &&
    Date.parse(a.start) === Date.parse(b.start) &&
    Date.parse(a.end) === Date.parse(b.end));

/** The words beside the next session there is now. Our own sentence of the one they were written for (`was`), still as
 *  we wrote it, tells of the new one, and the homework due on that day is due on the new day; not a word of the tutor's
 *  is touched. `changed`: what to tell the tutor, or null when it is the same one. `was` undefined: words from before it
 *  was kept with them. */
export function asNextIs(
  text: string,
  was: NextSession | null | undefined,
  next: NextSession | null,
  of: { zone: string; zoneNamed?: boolean; tutorZone: string }
): { text: string; changed: string | null } {
  const [old, day] =
    was === undefined
      ? (NEXT.exec(text) ?? [])
      : was
        ? [nextSentence(was, of), dayWords(was.start, zoneFor(of.tutorZone).timeZone)]
        : [];
  if (was === undefined ? !old || (next && old === nextSentence(next, of)) : same(was, next))
    return { text, changed: null };
  const changed = next
    ? `The next session is now ${whenWords(next, of).replace("from ", "")}.`
    : "There is no next session on your Schedule now.";
  // a session of theirs that isn't on the Schedule may be a true one
  if (!old || !text.includes(old) || (!next && !was)) return { text, changed };
  const now = withNext(text, old, next, of);
  const due = dueFor(next?.start ?? null, Date.now(), of.tutorZone);
  return { text: withDue(now, due, new RegExp(`, due ${day}(?=\\.$)`)), changed };
}

/** A day the homework was due that has passed is the one it would be due now. */
export function dueAhead(text: string, next: NextSession | null, tutorZone: string): string {
  const today = dayKeyIn(new Date(), zoneFor(tutorZone).timeZone);
  const said = dueIn(text, today);
  return said && said <= today
    ? withDue(text, dueFor(next?.start ?? null, Date.now(), tutorZone))
    : text;
}
