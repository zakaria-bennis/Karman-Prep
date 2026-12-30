// The student's own study plan with what a teacher or tutor set in the same list (portal/load.ts).
import { classExamWaits, classMinutes } from "@/lib/study-plan/beside-class";
import { dayKey } from "@/lib/student/streak";
import { homeworkOf, type homeworkReads, type RealHomework } from "./homework";

type Reads = Awaited<ReturnType<typeof homeworkReads>>;

/** Which plans may have one: Pro and Free, and the Pro a school gives. A tutor's code gives the same Pro and
 *  no plan (student/context.ts, ownPlan). */
export const hasStudyPlan = (planId: string) => ["pro", "free", "practice"].includes(planId);

/** The minutes of a day the class's homework takes, for the plan to leave free; none without a class. */
export const besideClass = (set: Promise<Reads> | null, nowMs: number) =>
  set?.then(({ items }) => classMinutes(items, dayKey(nowMs)));

/** The class's homework, then the plan's own tasks, then anything else that was set. */
export async function withSetWork(
  made: RealHomework,
  set: Promise<Reads> | null,
  done: { dailyDone: boolean; challengeDone: boolean },
  nowMs: number,
  /** Something the plan needs could not be read. */
  unread: boolean
): Promise<RealHomework> {
  const reads = await set;
  const given = reads && homeworkOf(reads, null, done, 0, nowMs);
  const work = given?.work ?? [];
  return {
    ...made,
    work: [...work.filter((w) => w.className), ...made.work, ...work.filter((w) => !w.className)],
    // the class's exam is the student's next one: never two
    ...(made.plan && reads && classExamWaits(reads.items, dayKey(nowMs))
      ? { plan: { ...made.plan, examDue: null } }
      : {}),
    ...(given?.failed || unread ? { failed: true } : {}),
  };
}
