// What an exam sitting tells its screens, and what they hand back (service.ts makes and takes these).
import type { PlanId } from "@/lib/plans/catalog";
import type { ExamPath } from "@/lib/quiz/signals";
import type { StudentQuizQuestion } from "@/types/quiz";
import type { ExamSection, ModuleKey } from "./plan";
import type { ExamResult } from "./result";

export class ExamError extends Error {
  constructor(
    message: string,
    /** "week": three exams in the last 7 days. "session": a class or session is today. "limit": the
     *  exam is beyond the plan. "running": another exam, `form`, still has time on its clock. */
    readonly kind:
      | "week"
      | "session"
      | "order"
      | "limit"
      | "missing"
      | "late"
      | "running"
      | "state" = "state",
    readonly form?: number
  ) {
    super(message);
    this.name = "ExamError";
  }
}

export type ExamAnswerInput = {
  questionId: string;
  answer: string | null;
  seconds: number;
  changes: number;
  flagged: boolean;
  path?: ExamPath | null;
  /** When it was given, on the server's clock; null when never answered. */
  answeredAt?: string | null;
  /** What this device had before it, none of it saved yet: the one that stood when the module ended counts. */
  earlier?: { answer: string | null; answeredAt: string }[];
};

export type ModuleView = {
  key: ModuleKey;
  section: ExamSection;
  number: 1 | 2;
  title: string;
  questions: StudentQuizQuestion[];
  saved: Record<
    string,
    {
      answer: string | null;
      flagged: boolean;
      seconds: number;
      changes: number;
      answeredAt?: string | null;
    }
  >;
  deadline: string;
  seconds: number;
};

type Sitting = {
  sittingId: string;
  form: number;
  serverNow: string;
  /** When each module that is over ended. */
  ended?: Partial<Record<ModuleKey, string>>;
};
export type SittingView = Sitting &
  (
    | { stage: "module"; module: ModuleView }
    | { stage: "break"; endsAt: string }
    | {
        stage: "done";
        result: ExamResult;
        left: number | null; // its missed questions still to put right; null when that could not be read
      }
  );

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
