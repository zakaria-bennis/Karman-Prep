// A status's words against the next session, when that isn't the one they were written for any more. Pure.
import { dayKeyIn } from "@/lib/daily-ten/day";
import { zoneFor } from "@/lib/mail/session-at";
import {
  barely,
  dayWords,
  dueIn,
  hoursOf,
  NEXT,
  nextSentence,
  whenWords,
  withDue,
  withNext,
} from "./status";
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
 *  is touched. The days and hours are the family's (`zone`), and so is the day homework is due; `tutorZone` only knows
 *  again a day that was told by the tutor's clock. `changed`: what to tell the tutor, or null when it is the same one.
 *  `was` undefined: words from before it was kept with them. */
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
        ? [
            nextSentence(was, of),
            [of.zone, of.tutorZone].map((z) => dayWords(was.start, zoneFor(z).timeZone)).join("|"),
          ]
        : [];
  if (was === undefined ? !old || (next && old === nextSentence(next, of)) : same(was, next))
    return { text, changed: null };
  const changed = next
    ? `The next session is now ${whenWords(next, of).replace("from ", "")}.`
    : "There is no next session on your Schedule now.";
  // a session of theirs that isn't on the Schedule may be a true one
  if (!old || !text.includes(old) || (!next && !was)) return { text, changed };
  const now = withNext(text, old, next, of);
  const due = dueFor(next?.start ?? null, Date.now(), of.zone);
  const { timeZone } = zoneFor(of.zone);
  const put = withDue(now, due, next, timeZone, new RegExp(`, due (?:${day})(?=\\.$)`));
  return { text: put.text, changed: both(changed, put.moved) };
}

export const both = (a: string | null, b: string | null) =>
  [a, b].filter(Boolean).join(" ") || null;

/** Words that told the times by one clock telling them by another: our own hours of the session and our own sentence of
 *  the next one, still as we wrote them. */
export function byClock(
  text: string,
  of: { session: { start: string; end: string } | null; next: NextSession | null },
  from: string,
  to: string
): string {
  const { session, next } = of;
  const now = next
    ? text.replace(nextSentence(next, { zone: from }), () => nextSentence(next, { zone: to }))
    : text;
  return session
    ? now.replace(hoursOf({ ...session, zone: from }), () => hoursOf({ ...session, zone: to }))
    : now;
}

/** Words opened again, the same way. Homework is never due the day it is given, so a day that has come or passed is the
 *  one it would be due now, and that is said too. So is one that was the day of the next session for the tutor alone, and
 *  comes after it for the family. */
export function asOpened(
  text: string,
  was: NextSession | null | undefined,
  next: NextSession | null,
  of: Parameters<typeof asNextIs>[3]
): { text: string; changed: string | null } {
  const { timeZone } = zoneFor(of.zone);
  const now = new Date();
  const today = dayKeyIn(now, timeZone);
  const said = dueIn(text, today);
  const on = (zone: string) => next && dayKeyIn(new Date(next.start), zone);
  const after = said && said === on(zoneFor(of.tutorZone).timeZone) && next && said > on(timeZone)!;
  const late =
    said && (said <= today || after)
      ? withDue(text, dueFor(next?.start ?? null, now.getTime(), of.zone), next, timeZone)
      : { text, moved: null };
  const put = asNextIs(late.text, was, next, of);
  return { text: put.text, changed: both(put.changed, late.moved) };
}

/** The tutor's words, written before the session was over, once it has ended before its time. Kept later (`keptAt`), the
 *  hours in them are the tutor's own. */
export function asEnded(
  text: string,
  keptAt: string | null | undefined,
  of: { start: string; end: string; zone: string; zoneNamed: boolean },
  ended: string | null
): { text: string; changed: string | null } {
  if (!ended || !keptAt || Date.parse(keptAt) >= Date.parse(ended)) return { text, changed: null };
  const now = hoursOf({ ...of, end: ended });
  return {
    text: text.replace(hoursOf(of), () => now),
    changed: barely(of.start, ended)
      ? "The session was ended right after it began."
      : `The session's hours are now ${now}.`,
  };
}
