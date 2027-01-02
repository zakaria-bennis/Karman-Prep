/*
 * The guarantee tracker a parent sees: each requirement of the score guarantee, how far along it is,
 * and exactly what is missing, warned early (the research's second pain: families learned the
 * conditions only when they claimed). Pure, so the portal and its tests read the same answer.
 *
 * The requirements are the ones in offer.ts (GUARANTEE.requirements for the Cohort,
 * GUARANTEE.private.requirements for Private 10 and 20). How each is counted:
 *   classes   Cohort: held classes less the ones marked missed (no_show), out of the program's
 *             total; at most CLASSES_MAY_MISS may be missed. Private: every
 *             session, so none may be missed. A cohort student's absence is the tutor's mark in
 *             class_attendance (withClassAttendance); a class with no mark is not counted as missed.
 *             One class made up at a workshop counts as attended (src/lib/guarantee/make-up.ts).
 *   tests     one full-length exam each week from the first class or session, counted at the exam's
 *             real finish time (weeklyTestTimes). Diagnostics and the placement exam are not weekly
 *             tests. The Cohort may take one a week late (GUARANTEE.lateTestsAllowed): a week with none
 *             is made up by a second test the week after, and ends the guarantee if it is not. Private may not. The weeks stop with the
 *             program: after the Cohort's nine, or a package's last session (`until`), and once the SAT has
 *             come, whether or not every hour was booked (asOfSat). The Cohort's last week is cut short by its
 *             SAT, so its test may be taken early, as a second one the week before.
 *   practice  homework due so far, done, at least GUARANTEE.practicePct percent.
 *   baseline  the starting score: the guarantee's official start (src/lib/guarantee/official-start.ts):
 *             in, a sent score report waiting for our check, or none.
 */
import { addDayKey } from "@/lib/dates/calendar-days";
import { centralDay } from "@/lib/dates/test-day";
import { sayDay } from "@/lib/pro-guarantee/words";
import {
  CLASSES_MAY_MISS,
  GUARANTEE,
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
} from "@/lib/marketing/offer";
import { isPlacement } from "@/lib/exams/placement";
import { START_IN_REVIEW } from "@/lib/guarantee/start-words";

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export type PromisePlan = "cohort" | "private-10" | "private-20";

export const isPromisePlan = (id: string | null | undefined): id is PromisePlan =>
  id === "cohort" || id === "private-10" || id === "private-20";

export interface PromiseInput {
  plan: PromisePlan;
  now: number;
  /** Classes (Cohort) or 1:1 sessions (Private) that have ended, with their status. */
  held: readonly { startsAt: string; status: string; madeUp?: boolean }[];
  /** The first class or session, held or not; null before anything is booked. */
  firstAt: string | null;
  /** The last session of a package whose every session is booked or held; null while more can come. */
  until?: string | null;
  /** The Cohort's own SAT: its weeks and its tests end there. */
  satDay?: string | null;
  /** Finished full-length exams. */
  exams: readonly { at: string }[];
  /** Homework due by now: whether each is done, and the day it was due. */
  due: readonly { done: boolean; day?: string }[];
  /** The starting score is in (a score report, or the placement exam finished); null when unknown. */
  /** Null when there is no way in to read (a plan without one). */
  /** "unknown" when the start could not be read: the row claims nothing ("Not yet", no reason). */
  baseline: "in" | "review" | "none" | "unknown" | null;
}

/** "count": the number alone, with no word beside it (the program is over, or the founder will weigh it). */
export type ReqState = "met" | "ok" | "warn" | "missed" | "later" | "count";

export interface MakeUp {
  by: string;
  tests: number;
}

export interface Requirement {
  key: "baseline" | "classes" | "tests" | "practice";
  /** One or two words. */
  name: string;
  /** "7 of 8", "92%", "In". */
  value: string;
  /** The same as a number: classes attended, tests taken, the practice percent; null with nothing to count. */
  count?: number | null;
  state: ReqState;
  /** What to do or know, one short line; empty when there is nothing to say. */
  say: string;
  /** A weekly test that can still be made up: the last full day for it, and how many tests it takes by then. */
  makeUp?: MakeUp;
}

/** "done": the program is over with nothing missed. "open": nothing is said of it, the founder will weigh it. */
export type PromiseState = "starting" | "on-track" | "attention" | "lost" | "done" | "open";

export interface PromiseStatus {
  state: PromiseState;
  requirements: Requirement[];
  /** The lines a parent must act on, most urgent first. */
  missing: string[];
}

const dayOf = (iso: string | number) => centralDay(new Date(iso));
const byTime = (a: string, b: string) => Date.parse(a) - Date.parse(b);
/** "January 18": every program is within months, so no year. */
export const monthDay = (day: string) => sayDay(day).replace(/, \d{4}$/, "");
/** "1 session was", "3 live classes were". */
const times = (n: number, what: string) =>
  n === 1 ? `1 ${what} was` : `${n} ${what}${what.endsWith("s") ? "es" : "s"} were`;

/** What happened with the weekly tests, and in which week. */
function gapSay({ missedWeeks, gap, makeUp, lateUsed }: Weekly, cohort: boolean): string {
  const week = `the week of ${monthDay(gap!.week)}`;
  if (missedWeeks > 1)
    return `No full-length test was completed in ${missedWeeks} weeks, the latest ${week}. The guarantee requires one every week.`;
  const none = `No full-length test was completed for ${week}`;
  if (makeUp) return `${none}.`;
  if (cohort && lateUsed) return `${none}, and the one late test allowed was already used.`;
  if (cohort && gap!.by) return `${none}, and it was not made up by ${monthDay(gap!.by)}.`;
  return `${none}. The guarantee requires one every week.`;
}

export function promiseStatus(input: PromiseInput): PromiseStatus {
  const cohort = input.plan === "cohort";
  const reqs: Requirement[] = [];

  // the starting score: asked for before the first class or session (the guarantee's own words), so
  // a family that has just paid is not told something is wrong while there is still time
  const started = Boolean(input.firstAt && Date.parse(input.firstAt) <= input.now);
  reqs.push(
    input.baseline === "in"
      ? { key: "baseline", name: "Start score", value: "In", state: "met", say: "" }
      : input.baseline === "review"
        ? // the family sent a score report and it waits for our check: nothing is missing
          { key: "baseline", name: "Start score", value: START_IN_REVIEW, state: "later", say: "" }
        : input.baseline === null || input.baseline === "unknown" || !started
          ? { key: "baseline", name: "Start score", value: "Not yet", state: "later", say: "" }
          : {
              key: "baseline",
              name: "Start score",
              value: "Missing",
              state: "warn",
              say: "There is no starting score yet.",
            }
  );

  // classes or sessions
  const gone = input.held.filter((s) => s.status === "no_show");
  const unmade = gone.filter((s) => !s.madeUp).map((s) => s.startsAt);
  const missedClasses = unmade.length;
  const lastMissed = missedClasses ? monthDay(dayOf(unmade.sort(byTime).at(-1)!)) : "";
  const attended = input.held.length - missedClasses;
  // a full-length exam each week since the first class or session
  const lateAllowed = cohort ? GUARANTEE.lateTestsAllowed : 0;
  const tests = weeklyTests(input, {
    late: lateAllowed,
    ...(cohort ? { most: MARCH_PROGRAM.weeks } : {}),
  });

  const allowed = cohort ? CLASSES_MAY_MISS : 0;
  const classesName = cohort ? "Classes" : "Sessions";
  if (!input.held.length) {
    reqs.push({
      key: "classes",
      name: classesName,
      value: "None yet",
      count: 0,
      state: "later",
      say: "",
    });
  } else if (missedClasses > allowed) {
    reqs.push({
      key: "classes",
      name: classesName,
      value: `${attended} of ${input.held.length}`,
      count: attended,
      state: "missed",
      say: `${times(missedClasses, cohort ? "live class" : "session")} missed${missedClasses === 1 ? "" : ", the latest"} on ${lastMissed}. The guarantee ${cohort ? `allows ${allowed}` : "requires every session"}.`,
    });
  } else {
    // two missed is the most there may be; once the classes are over there is nothing left to be careful of
    const noneLeft = cohort && missedClasses === allowed && !tests.over;
    reqs.push({
      key: "classes",
      name: classesName,
      value: `${attended} of ${input.held.length}`,
      count: attended,
      state: noneLeft ? "warn" : "ok",
      say: noneLeft
        ? `${times(allowed, "live class")} missed, the most the guarantee allows.`
        : gone.length > missedClasses
          ? "One missed class was made up at a workshop."
          : "",
    });
  }

  if (tests.weeks === 0) {
    reqs.push({
      key: "tests",
      name: "Weekly tests",
      value: tests.thisWeek ? "1 taken" : "None yet",
      count: tests.thisWeek ? 1 : 0,
      state: tests.thisWeek ? "ok" : "later",
      say: input.firstAt && !tests.thisWeek ? "The first test is due this week." : "",
    });
  } else {
    const taken = tests.weeks - tests.missedWeeks;
    // one missed week can be made up with a second test the week after; any other ends the guarantee
    const lost = tests.missedWeeks > 0 && !tests.makeUp;
    reqs.push({
      key: "tests",
      name: "Weekly tests",
      value: `${taken} of ${tests.weeks}`,
      count: taken + (tests.thisWeek ? 1 : 0),
      // a test not yet due is not behind (founder, 2026-12-08: a new student is never off track): this
      // week's test, still ahead, is the neutral "Not yet"; only a week that went by with none warns
      state: lost
        ? "missed"
        : tests.makeUp
          ? "warn"
          : tests.over
            ? "met"
            : tests.thisWeek
              ? "ok"
              : "later",
      say: tests.gap
        ? gapSay(tests, cohort)
        : tests.over || tests.thisWeek
          ? ""
          : "This week's test is still due.",
      ...(tests.makeUp ? { makeUp: tests.makeUp } : {}),
    });
  }

  // assigned practice
  const done = input.due.filter((d) => d.done).length;
  if (!input.due.length) {
    reqs.push({
      key: "practice",
      name: "Practice",
      value: "None due",
      count: null,
      state: "later",
      say: "",
    });
  } else {
    const pct = Math.floor((done / input.due.length) * 100);
    reqs.push({
      key: "practice",
      name: "Practice",
      value: `${pct}%`,
      count: pct,
      state: pct >= GUARANTEE.practicePct ? "ok" : "warn",
      say:
        pct >= GUARANTEE.practicePct
          ? ""
          : `Weekly practice is at ${pct}%. The guarantee requires ${GUARANTEE.practicePct}%.`,
    });
  }

  const missedOne = reqs.some((r) => r.state === "missed");
  const warned = reqs.some((r) => r.state === "warn");
  const order: ReqState[] = ["missed", "warn"];
  const missing = order.flatMap((s) =>
    reqs.filter((r) => r.state === s && r.say).map((r) => r.say)
  );
  return {
    state: missedOne ? "lost" : warned ? "attention" : started ? "on-track" : "starting",
    requirements: reqs,
    missing,
  };
}

type Counts = Omit<PromiseInput, "baseline">;

/** A Private package's own sessions are not over by the SAT of `day`: one of them was held after it, or is
 *  booked for later. Sessions added to a finished package do not count here. */
export function packageGoesOn(counts: Counts, day: string): boolean {
  const hours = PRIVATE_PACKAGES.find((p) => p.id === counts.plan)?.hours;
  if (!hours) return false;
  const held = counts.held.map((h) => dayOf(h.startsAt)).sort();
  return (
    held.slice(0, hours).some((d) => d > day) ||
    (held.length < hours && !!counts.until && dayOf(counts.until) > day)
  );
}

/** What the guarantee counts, as it stood at the SAT of `day`: the work ends there. The weeks spent waiting for
 *  the scores, and a session or homework added after the test, are never held against the student. The same
 *  counts (the very object) when that SAT is still to come, or fell in the middle of a package. */
export function asOfSat(counts: Counts, day: string | null | undefined): Counts {
  if (!day || day >= centralDay(new Date(counts.now)) || packageGoesOn(counts, day)) return counts;
  const held = counts.held.filter((h) => dayOf(h.startsAt) <= day);
  if (!held.length && counts.plan !== "cohort") return counts;
  return {
    ...counts,
    held,
    due: counts.due.filter((d) => !d.day || d.day <= day),
    ...(counts.plan === "cohort"
      ? {}
      : {
          until: held
            .map((h) => h.startsAt)
            .sort((a, b) => Date.parse(a) - Date.parse(b))
            .at(-1),
        }),
  };
}

interface Weekly {
  weeks: number;
  missedWeeks: number;
  thisWeek: boolean;
  over: boolean;
  open: number;
  /** How the one missed week can still be made up; null when it cannot, or nothing was missed. */
  makeUp: MakeUp | null;
  /** The latest week with no test, by its first day, and the last day it could be made up (null when it never could). */
  gap: { week: string; by: string | null } | null;
  /** The one late test allowed was used. */
  lateUsed: boolean;
}

/** Weeks counted from the first class or session: the whole weeks gone by, how many of those had no
 *  exam, whether the week now running has one, and whether the program's weeks are over. `late` weeks may
 *  be made up by a second test the week after; `most` is how many weeks the program has, and `open` how many of
 *  them there are from the first class to the SAT. */
export function weeklyTests(
  input: Pick<PromiseInput, "firstAt" | "exams" | "now" | "until" | "satDay">,
  { late = 0, most = Infinity }: { late?: number; most?: number } = {}
): Weekly {
  const none: Weekly = {
    weeks: 0,
    missedWeeks: 0,
    thisWeek: false,
    over: false,
    makeUp: null,
    gap: null,
    lateUsed: false,
    open: most,
  };
  if (!input.firstAt) return none;
  const start = Date.parse(input.firstAt);
  if (!(start <= input.now)) return none;
  const last = input.until ? Date.parse(input.until) : Infinity;
  // the SAT day's own end, Central
  const sat = input.satDay ? Date.parse(`${input.satDay}T06:00:00Z`) + DAY : Infinity;
  const open = Math.max(0, Math.min(most, Math.ceil((sat - start) / WEEK)));
  const gone = Math.floor((Math.min(input.now, last) - start) / WEEK);
  const over = input.now > last || input.now >= sat || gone >= open;
  const weeks = input.now >= sat ? open : Math.min(gone, open);
  /** The week the SAT cuts short, when it does. */
  const short = start + open * WEEK > sat ? open - 1 : -1;
  const taken = new Map<number, number>();
  for (const e of input.exams) {
    const t = Date.parse(e.at);
    if (t < start || t > input.now || t >= sat) continue;
    const w = Math.floor((t - start) / WEEK);
    taken.set(w, (taken.get(w) ?? 0) + 1);
  }
  /** The short week's test, taken as a second one the week before. */
  const early = () => (taken.get(short - 1) ?? 0) > 1;
  /** The last full day of week `w`: the day before the next begins, and before the SAT. */
  const lastDay = (w: number) => {
    const next = addDayKey(dayOf(start + (w + 1) * WEEK), -1);
    const beforeSat = input.satDay ? addDayKey(input.satDay, -1) : next;
    return next < beforeSat ? next : beforeSat;
  };
  let missedWeeks = 0;
  let latest = -1;
  let madeUp = 0;
  for (let w = 0; w < weeks; w++) {
    if (taken.has(w)) continue;
    if (w === short && early()) continue;
    const next = taken.get(w + 1) ?? 0;
    if (madeUp < late && next > (w + 1 < weeks || !over ? 1 : 0)) {
      madeUp++;
      taken.set(w + 1, next - 1);
    } else {
      missedWeeks++;
      latest = w;
    }
  }
  // only the week that just went by, and only while the one after it runs and the SAT is ahead
  const canMakeUp =
    late > madeUp && missedWeeks === 1 && latest === weeks - 1 && gone === weeks && input.now < sat;
  const today = dayOf(input.now);
  const makeUp = canMakeUp
    ? {
        by: lastDay(weeks) > today ? lastDay(weeks) : today,
        // this week has its own test too, unless the program's weeks are over
        tests: Math.max(1, (over ? 1 : 2) - (taken.get(weeks) ?? 0)),
      }
    : null;
  /** The last day week `w` could be made up: null when the SAT came first. */
  const madeUpBy = (w: number) => {
    const by = lastDay(w + 1);
    return by >= dayOf(start + (w + 1) * WEEK) ? by : null;
  };
  return {
    weeks,
    missedWeeks,
    thisWeek: !over && (taken.has(weeks) || (weeks === short && early())),
    over,
    open,
    makeUp,
    gap:
      latest < 0
        ? null
        : {
            week: dayOf(start + latest * WEEK),
            by: madeUpBy(latest),
          },
    lateUsed: madeUp > 0,
  };
}

/** Whether this week's test is done, for Today. A week to make up is not done until the second test. Null while no
 *  week of the program runs. */
export function examDone(
  counts: Parameters<typeof weeklyTests>[0],
  cohort: boolean
): boolean | null {
  const tests = weeklyTests(counts, {
    late: cohort ? GUARANTEE.lateTestsAllowed : 0,
    ...(cohort ? { most: MARCH_PROGRAM.weeks } : {}),
  });
  if (!counts.firstAt || Date.parse(counts.firstAt) > counts.now || tests.over) return null;
  return tests.thisWeek && !tests.makeUp;
}

/** Assigned practice that has come due, for the guarantee's percent. Left out: work that only waits on Today
 *  (due later), work due today and not done yet, and a class post, which nobody can mark done. */
export const practiceDue = (
  work: readonly { id: string; from: number; state: string; waits?: boolean }[]
): { done: boolean }[] =>
  work
    .filter(
      (w) =>
        !w.waits &&
        !w.id.startsWith("cohort:") &&
        (w.from < 0 || (w.from === 0 && w.state === "done"))
    )
    .map((w) => ({ done: w.state === "done" }));

/** The weekly tests, each at its real finish time: the twenty full-length exams (exam_sittings, not the
 *  placement exam) and the older full-length tests taken as quiz runs. Diagnostics are left out. */
export function weeklyTestTimes(
  sittings: readonly { form: number; completed_at: string | null }[],
  runs: readonly { kind: string; completed_at: string | null }[]
): { at: string }[] {
  return [
    ...sittings.filter((x) => x.completed_at && !isPlacement(x.form)).map((x) => x.completed_at!),
    ...runs.filter((r) => r.completed_at && r.kind === "full-test").map((r) => r.completed_at!),
  ]
    .sort()
    .map((at) => ({ at }));
}

/** A cohort class the tutor marked the student absent from counts as missed (class_attendance); the
 *  class's own status is about the class, not this student. */
export function withClassAttendance<T extends { id: string; status: string }>(
  held: readonly T[],
  marks: readonly { session_id: string; present: boolean }[]
): T[] {
  const absent = new Set(marks.filter((m) => !m.present).map((m) => m.session_id));
  const present = new Set(marks.filter((m) => m.present).map((m) => m.session_id));
  return held.map((h) =>
    absent.has(h.id)
      ? { ...h, status: "no_show" }
      : present.has(h.id) && h.status === "no_show"
        ? { ...h, status: "completed" }
        : h
  );
}
