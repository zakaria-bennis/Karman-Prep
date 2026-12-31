// The student's own study plan with what a teacher or tutor set in the same list (portal/load.ts).
import type { CalendarData } from "@/components/student-portal/calendar/load";
import { classExamWaits, classMinutes } from "@/lib/study-plan/beside-class";
import { loadPlanAnswers } from "@/lib/study-plan/answers";
import type { StoredDay } from "@/lib/study-plan/engine";
import { keptPieces } from "@/lib/study-plan/kept";
import { planRuns, planSince, type PlanRunRow } from "@/lib/study-plan/store";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BegunMap } from "./begun";
import { quiet } from "./safe-reads";
import type { StudentRows } from "./student-rows";
import { dayKey } from "@/lib/student/streak";
import { homeworkOf, type homeworkReads, type RealHomework } from "./homework";

/** The answers a study plan is built from. */
export const planAnswers = (
  db: SupabaseClient,
  clerkId: string,
  rows: Pick<StudentRows, "runAnswers" | "examAnswers" | "challenges" | "account">,
  nowMs: number
) =>
  quiet(
    loadPlanAnswers(
      db,
      clerkId,
      planSince(nowMs),
      { quiz: rows.runAnswers, exam: rows.examAnswers, challenge: rows.challenges },
      rows.account.then((a) => a.time_zone)
    )
  );

/** What a Cohort student did on their own plan, once the class's homework has taken over (study-plan/kept.ts). */
export const ownDone = (
  account: { study_plan_days: readonly StoredDay[] } | null,
  runs: readonly PlanRunRow[],
  begun: BegunMap,
  nowMs: number,
  zone: string
) =>
  account
    ? keptPieces(
        account.study_plan_days,
        planRuns(runs, planSince(nowMs), zone),
        begun,
        dayKey(nowMs, zone)
      )
    : [];

type Reads = Awaited<ReturnType<typeof homeworkReads>>;

/** Which plans may have one: Pro and Free, and the Pro a school gives. A tutor's code gives the same Pro and
 *  no plan, and a Cohort has one until its class's homework takes over (student/context.ts, ownPlan). */
export const hasStudyPlan = (planId: string) => ["pro", "free", "practice"].includes(planId);

/** The minutes of a day the class's homework takes, for the plan to leave free; none without a class. */
export const besideClass = (set: Promise<Reads> | null, nowMs: number, zone: string) =>
  set?.then(({ items }) => classMinutes(items, dayKey(nowMs, zone), zone));

/** The class's homework, then the plan's own tasks, then anything else that was set. */
export async function withSetWork(
  made: RealHomework,
  set: Promise<Reads> | null,
  done: { dailyDone: boolean; challengeDone: boolean },
  nowMs: number,
  zone: string,
  /** Something the plan needs could not be read. */
  unread: boolean,
  /** A Cohort student's, for the classes ahead. */
  calendar: CalendarData | null = null
): Promise<RealHomework> {
  const reads = await set;
  const given = reads && homeworkOf(reads, calendar, done, 0, nowMs, zone);
  const work = given?.work ?? [];
  return {
    ...made,
    classes: given?.classes ?? [],
    examOpensOn: given?.examOpensOn ?? null,
    work: [...work.filter((w) => w.className), ...made.work, ...work.filter((w) => !w.className)],
    // the class's exam is the student's next one: never two
    ...(made.plan && reads && classExamWaits(reads.items, dayKey(nowMs, zone))
      ? { plan: { ...made.plan, examDue: null } }
      : {}),
    ...(given?.failed || unread ? { failed: true } : {}),
  };
}
