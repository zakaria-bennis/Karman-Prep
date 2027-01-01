// A made-up Pro student's day, for HomeworkToday.test.tsx.
import type { TaskType } from "@/lib/study-plan/engine";
import { workOfTask } from "@/lib/study-plan/work";

export const TODAY = "2026-12-22";
export const task = (type: TaskType, skillId: string) => ({
  id: `${type}:${skillId}:${TODAY}`,
  type,
  skillId,
  why: "New skill",
  since: TODAY,
});
export const student = (
  over: {
    dailyDone?: boolean;
    locked?: boolean;
    due?: string | null;
    form?: number | null;
    kept?: boolean | null;
    streak?: number;
  } = {}
) => ({
  streak: over.streak ?? 6,
  today: {
    dailyDone: over.dailyDone ?? false,
    challengeDone: over.dailyDone ?? false,
    kept: over.kept === undefined ? !!over.dailyDone : over.kept,
  },
  student: { days: 20, exams: [] },
  planId: "pro",
  access: { questionsLeft: null as number | null },
  homework: {
    work: [task("lesson", "rw-main-idea"), task("set", "m-percentages")].map((t) =>
      workOfTask(t, TODAY, TODAY, over.locked ?? false)
    ),
    classes: [],
    dailyDone: over.dailyDone ?? false,
    challengeDone: over.dailyDone ?? false,
    weekNow: 1,
    weeks: null,
    examOpensOn: null,
    plan: {
      examDue: over.due === undefined ? "2026-12-26" : over.due,
      examForm: over.form ?? null,
    },
  },
});
