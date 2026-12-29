/*
 * The one streak (founder, 2026-12-23): one finished task a day keeps it. There were two under one name,
 * the Challenge's and the Daily 10's, which counted and broke by different rules. One missed day in seven is free (founder,
 * 2026-12-23); a Streak saver can keep a second (src/lib/play/saver.ts). Pure: the days come from
 * kept-days.ts. The Pro guarantee counts full Daily 10s on its own (src/lib/pro-guarantee), and the coin
 * multiplier still asks for the Challenge itself (src/lib/coins/multiplier.ts).
 */

/** What a student can finish. */
export type Finished =
  | "daily"
  | "challenge"
  | "set"
  | "trial"
  | "review"
  | "exam"
  | "endless"
  | "strategy";

/** The fewest questions that make a review or a time trial a finished task. */
export const TASK_QUESTIONS = 5;

/** How many questions of a finished run were answered. A time trial keeps a question its clock ran out on, or that
 *  was handed in blank, as asked, and so does a mistake set: their own counts leave those out. */
export const answeredIn = (run: {
  total?: number | null;
  answered?: number | null;
  trial?: { answered?: number } | null;
}): number => run.trial?.answered ?? run.answered ?? run.total ?? 0;

/** Whether finishing it keeps the streak (a lesson and a pack of the plan's flashcards do too). A handful
 *  of quick questions does not (founder, 2026-12-23), and Endless mode has no end to reach: three misses
 *  close it, so a run of any length would be that shortcut. */
export function keepsStreak(what: Finished, questions: number): boolean {
  if (what === "endless" || what === "strategy") return false;
  return what === "review" || what === "trial" ? questions >= TASK_QUESTIONS : true;
}

const DAY_MS = 86_400_000;

/** A local calendar day as YYYY-MM-DD, in the given IANA time zone. */
export function dayKey(at: string | number | Date, timeZone = "America/Chicago"): string {
  const d = at instanceof Date ? at : new Date(at);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

const shift = (key: string, days: number) =>
  new Date(Date.parse(`${key}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * Current and longest streak. Walking back from today, a missed day is forgiven once in any
 * seven days (the rest day); a second miss within seven days ends the streak. Today without
 * practice yet doesn't break it. Rest days don't add to the count.
 */
export function streaks(
  practiceDays: Iterable<string>,
  today: string
): {
  current: number;
  longest: number;
} {
  const days = new Set(practiceDays);
  if (days.size === 0) return { current: 0, longest: 0 };
  const sorted = [...days].sort();
  const first = sorted[0];

  // Longest: scan forward over every day from the first practice to today.
  let longest = 0;
  let run = 0;
  let lastRest: string | null = null;
  for (let k = first; k <= today; k = shift(k, 1)) {
    if (days.has(k)) {
      run += 1;
      longest = Math.max(longest, run);
    } else if (k === today) {
      break;
    } else if (run > 0 && (lastRest === null || k > shift(lastRest, 6))) {
      lastRest = k;
    } else {
      run = 0;
      lastRest = null;
    }
  }

  // Current: walk back from today (or yesterday, if today has no practice yet).
  let current = 0;
  let rest: string | null = null;
  let k = days.has(today) ? today : shift(today, -1);
  for (let guard = 0; guard < 4000 && k >= first; guard++, k = shift(k, -1)) {
    if (days.has(k)) current += 1;
    else if (current > 0 && (rest === null || k < shift(rest, -6))) rest = k;
    else if (current === 0 && rest === null) rest = k;
    else break;
  }
  return { current, longest: Math.max(longest, current) };
}

/** Yesterday, when it was missed and the week's free day kept the whole streak through it; else null (a second
 *  missed day in a week shortens it or ends it, and a Streak saver is offered instead: src/lib/play/saver.ts). */
export function freeDayOf(practiceDays: Iterable<string>, today: string): string | null {
  const before = [...practiceDays].filter((day) => day < today);
  const yesterday = shift(today, -1);
  if (before.includes(yesterday)) return null;
  const kept = streaks(before, today).current;
  return kept > 0 && kept === streaks(before, yesterday).current ? yesterday : null;
}

/** The key in student_settings.prefs that says the free day has been introduced (FreeDay.tsx). */
export const FREE_DAY_SHOWN = "freeDayShown";
