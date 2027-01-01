// What the Exams page is told (service.ts, examList).
import type { PlanId } from "@/lib/plans/catalog";
import type { ExamLevel } from "./placement";
import type { HoldView, WeekView } from "./start-state";

export type Access = {
  /** The test switch is on and this caller may use it (an admin). */
  testSwitch: boolean;
  /** The student's plan, for the upgrade words when an exam is beyond it. */
  planId: PlanId;
  /** A Cohort seat that has not opened yet, and when it does: said where a larger plan is offered. */
  cohortOpens?: { at: string | null; full?: true };
  /** Numbered exams the plan opens (Free 0, Practice 5, Pro 20; the placement exam is outside it);
   *  null when every one. See plan-exams.ts. */
  limit: number | null;
};

export type ExamListItem = {
  form: number;
  /** "upgrade": not started, and beyond the student's plan. */
  status: "done" | "in-progress" | "next" | "later" | "upgrade";
  total: number | null;
  /** The two section scores of a scored exam, for the bars under its total. */
  reading: number | null;
  math: number | null;
  /** Standard or Hard; the placement exam shows neither. */
  level: ExamLevel | null;
  completedAt: string | null;
};

export type ExamList = {
  exams: ExamListItem[];
  next: number | null;
  /** The next exam is one the student's tutor chose for them. */
  picked: boolean;
  /** The week's count: three exams in any 7 days (start-rule.ts). */
  week: WeekView;
  /** Why the next exam cannot be started now; null when it can, or when the test switch opens it. */
  hold: HoldView | null;
  /** The student's time zone, for the time the next exam opens. */
  zone: string;
  opensWith: "open" | "test-switch" | null;
  access: Access;
  /** An exam started and not finished (it keeps its own time). */
  running: number | null;
};
