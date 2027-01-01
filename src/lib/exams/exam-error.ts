/* What an exam refuses, and why: the sentence is the student's, the kind is for the screen. */
export class ExamError extends Error {
  constructor(
    message: string,
    /** "week": three exams in the last 7 days. "session": a class or session is today. "limit": the
     *  exam is beyond the plan. "running": another exam, `form`, still has time on its clock. "gone": it ended with
     *  no answer in it and was put away (unanswered.ts). */
    readonly kind:
      | "week"
      | "session"
      | "order"
      | "limit"
      | "missing"
      | "late"
      | "running"
      | "gone"
      | "state" = "state",
    readonly form?: number
  ) {
    super(message);
    this.name = "ExamError";
  }
}

export const isGone = (error: unknown): boolean =>
  error instanceof ExamError && error.kind === "gone";

/** What `work` gives, or null when the exam it moved on was put away. */
export const unlessGone = <T>(work: Promise<T>): Promise<T | null> =>
  work.catch((error: unknown) => {
    if (isGone(error)) return null;
    throw error;
  });
