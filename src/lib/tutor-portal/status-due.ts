// A status's words against the next session, when that isn't the one they were written for any more. Pure.
import { dayKeyIn } from "@/lib/daily-ten/day";
import { zoneFor } from "@/lib/mail/session-at";
import {
  dayWords,
  dueIn,
  NEXT,
  nextSentence,
  whenWords,
  withDue,
  withNext,
  withTime,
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
  const { timeZone } = zoneFor(of.tutorZone);
  const put = withDue(now, due, next, timeZone, new RegExp(`, due ${day}(?=\\.$)`));
  return { text: put.text, changed: both(changed, put.moved) };
}

const both = (a: string | null, b: string | null) => [a, b].filter(Boolean).join(" ") || null;

/** Words that told the times by one clock telling them by another: our own line of the session and our own sentence of the
 *  next one, still as we wrote them. */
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
  return session && withTime(text, { ...session, zone: from }) === text
    ? withTime(now, { ...session, zone: to })
    : now;
}

/** Words opened again, the same way. Homework is never due the day it is given, so a day that has come or passed is the
 *  one it would be due now, and that is said too. */
export function asOpened(
  text: string,
  was: NextSession | null | undefined,
  next: NextSession | null,
  of: Parameters<typeof asNextIs>[3]
): { text: string; changed: string | null } {
  const { timeZone } = zoneFor(of.tutorZone);
  const today = dayKeyIn(new Date(), timeZone);
  const said = dueIn(text, today);
  const late =
    said && said <= today
      ? withDue(text, dueFor(next?.start ?? null, Date.now(), of.tutorZone), next, timeZone)
      : { text, moved: null };
  const now = asNextIs(late.text, was, next, of);
  return { text: now.text, changed: both(now.changed, late.moved) };
}
