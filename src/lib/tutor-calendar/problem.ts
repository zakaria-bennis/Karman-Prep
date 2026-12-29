// What can go wrong with a tutor's calendar at Google or Microsoft, by what is to be done about it.
export type CalendarProblemKind =
  /** The access token has run out: a fresh one, once. */
  | "expired"
  /** They took the permission back, or it ran out: the tutor connects again. */
  | "again"
  /** The Karman calendar was deleted there: the tutor connects again. */
  | "deleted"
  /** What was asked for isn't there. */
  | "gone"
  /** There already. */
  | "taken"
  /** Busy, slow or down: try later. */
  | "later"
  /** This one request will never be accepted. */
  | "refused";

export class CalendarProblem extends Error {
  constructor(
    readonly kind: CalendarProblemKind,
    /** The answer's status, for the log. Never the answer itself: it can name the tutor. */
    readonly status = 0,
    /** How long they asked us to wait. */
    readonly waitMs = 0
  ) {
    super(`calendar ${kind} ${status}`);
  }
}

export const isProblem = (e: unknown, ...kinds: CalendarProblemKind[]): e is CalendarProblem =>
  e instanceof CalendarProblem && kinds.includes(e.kind);
