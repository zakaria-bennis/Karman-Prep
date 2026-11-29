/*
 * The guarantee tracker a parent sees: each requirement of the score guarantee, how far along it is,
 * and exactly what is missing, warned early (the research's second pain: families learned the
 * conditions only when they claimed). Pure, so the portal and its tests read the same answer.
 *
 * The requirements are the ones in offer.ts (GUARANTEE.requirements for the Cohort,
 * GUARANTEE.private.requirements for Private 10 and 20). How each is counted:
 *   classes   Cohort: held classes less the ones marked missed (no_show), out of the program's
 *             total; at most total less GUARANTEE.minClassesAttended may be missed. Private: every
 *             session, so none may be missed. A class with no attendance record is not counted as
 *             missed: attendance comes from Zoom and the tutor.
 *   tests     one full-length exam each week from the first class or session. The Cohort may take
 *             one a week late (GUARANTEE.lateTestsAllowed); Private may not.
 *   practice  homework due so far, done, at least GUARANTEE.practicePct percent.
 *   baseline  the starting score: a score report in, or the placement exam finished.
 */
import { GUARANTEE, MARCH_PROGRAM } from "@/lib/marketing/offer";

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export type PromisePlan = "cohort" | "private-10" | "private-20";

export const isPromisePlan = (id: string | null | undefined): id is PromisePlan =>
  id === "cohort" || id === "private-10" || id === "private-20";

export interface PromiseInput {
  plan: PromisePlan;
  now: number;
  /** Classes (Cohort) or 1:1 sessions (Private) that have ended, with their status. */
  held: readonly { startsAt: string; status: string }[];
  /** The first class or session, held or not; null before anything is booked. */
  firstAt: string | null;
  /** Finished full-length exams. */
  exams: readonly { at: string }[];
  /** Homework due by now: whether each is done. */
  due: readonly { done: boolean }[];
  /** The starting score is in (a score report, or the placement exam finished); null when unknown. */
  baseline: boolean | null;
}

export type ReqState = "met" | "ok" | "warn" | "missed" | "later";

export interface Requirement {
  key: "baseline" | "classes" | "tests" | "practice";
  /** One or two words. */
  name: string;
  /** "7 of 8", "92%", "In". */
  value: string;
  state: ReqState;
  /** What to do or know, one short line; empty when there is nothing to say. */
  say: string;
}

export type PromiseState = "starting" | "on-track" | "attention" | "lost";

export interface PromiseStatus {
  state: PromiseState;
  requirements: Requirement[];
  /** The lines a parent must act on, most urgent first. */
  missing: string[];
}

export function promiseStatus(input: PromiseInput): PromiseStatus {
  const cohort = input.plan === "cohort";
  const reqs: Requirement[] = [];

  // the starting score
  reqs.push(
    input.baseline === null
      ? { key: "baseline", name: "Start score", value: "Not yet", state: "later", say: "" }
      : input.baseline
        ? { key: "baseline", name: "Start score", value: "In", state: "met", say: "" }
        : {
            key: "baseline",
            name: "Start score",
            value: "Missing",
            state: "warn",
            say: "Upload the SAT score report, or take the placement exam.",
          }
  );

  // classes or sessions
  const missedClasses = input.held.filter((s) => s.status === "no_show").length;
  const attended = input.held.length - missedClasses;
  const allowed = cohort ? MARCH_PROGRAM.totalClasses - GUARANTEE.minClassesAttended : 0;
  const classesName = cohort ? "Classes" : "Sessions";
  if (!input.held.length) {
    reqs.push({ key: "classes", name: classesName, value: "None yet", state: "later", say: "" });
  } else if (missedClasses > allowed) {
    reqs.push({
      key: "classes",
      name: classesName,
      value: `${attended} of ${input.held.length}`,
      state: "missed",
      say: cohort
        ? `${missedClasses} classes missed. The guarantee allows ${allowed}.`
        : `${missedClasses === 1 ? "A session was" : `${missedClasses} sessions were`} missed.`,
    });
  } else {
    const left = allowed - missedClasses;
    reqs.push({
      key: "classes",
      name: classesName,
      value: `${attended} of ${input.held.length}`,
      state: cohort && left === 0 ? "warn" : "ok",
      say: cohort && left === 0 && missedClasses > 0 ? "No more classes can be missed." : "",
    });
  }

  // a full-length exam each week since the first class or session
  const tests = weeklyTests(input);
  const lateAllowed = cohort ? GUARANTEE.lateTestsAllowed : 0;
  if (tests.weeks === 0) {
    reqs.push({
      key: "tests",
      name: "Weekly tests",
      value: tests.thisWeek ? "1 taken" : "None yet",
      state: tests.thisWeek ? "ok" : "later",
      say: input.firstAt && !tests.thisWeek ? "The first is due this week." : "",
    });
  } else {
    const taken = tests.weeks - tests.missedWeeks;
    reqs.push({
      key: "tests",
      name: "Weekly tests",
      value: `${taken} of ${tests.weeks}`,
      state:
        tests.missedWeeks > lateAllowed
          ? "missed"
          : tests.missedWeeks > 0 || !tests.thisWeek
            ? "warn"
            : "ok",
      say:
        tests.missedWeeks > lateAllowed
          ? `${tests.missedWeeks === 1 ? "A week" : `${tests.missedWeeks} weeks`} went without a test.`
          : tests.missedWeeks > 0
            ? "One week was missed. Take a test this week to make it up."
            : tests.thisWeek
              ? ""
              : "This week's test is due by Saturday.",
    });
  }

  // assigned practice
  const done = input.due.filter((d) => d.done).length;
  if (!input.due.length) {
    reqs.push({ key: "practice", name: "Practice", value: "None due", state: "later", say: "" });
  } else {
    const pct = Math.floor((done / input.due.length) * 100);
    reqs.push({
      key: "practice",
      name: "Practice",
      value: `${pct}%`,
      state: pct >= GUARANTEE.practicePct ? "ok" : "warn",
      say:
        pct >= GUARANTEE.practicePct
          ? ""
          : `${GUARANTEE.practicePct}% is needed. ${input.due.length - done} assigned ${
              input.due.length - done === 1 ? "piece is" : "pieces are"
            } not done.`,
    });
  }

  const lost = reqs.some((r) => r.state === "missed");
  const warned = reqs.some((r) => r.state === "warn");
  const started = Boolean(input.firstAt && Date.parse(input.firstAt) <= input.now);
  const order: ReqState[] = ["missed", "warn"];
  const missing = order.flatMap((s) =>
    reqs.filter((r) => r.state === s && r.say).map((r) => r.say)
  );
  return {
    state: lost ? "lost" : warned ? "attention" : started ? "on-track" : "starting",
    requirements: reqs,
    missing,
  };
}

/** Weeks counted from the first class or session: the whole weeks gone by, how many of those had no
 *  exam, and whether the week now running has one. */
export function weeklyTests(input: Pick<PromiseInput, "firstAt" | "exams" | "now">): {
  weeks: number;
  missedWeeks: number;
  thisWeek: boolean;
} {
  if (!input.firstAt) return { weeks: 0, missedWeeks: 0, thisWeek: false };
  const start = Date.parse(input.firstAt);
  if (!(start <= input.now)) return { weeks: 0, missedWeeks: 0, thisWeek: false };
  const weeks = Math.floor((input.now - start) / WEEK);
  const taken = new Set(
    input.exams
      .map((e) => Date.parse(e.at))
      .filter((t) => t >= start && t <= input.now)
      .map((t) => Math.floor((t - start) / WEEK))
  );
  let missedWeeks = 0;
  for (let w = 0; w < weeks; w++) if (!taken.has(w)) missedWeeks++;
  return { weeks, missedWeeks, thisWeek: taken.has(weeks) };
}
