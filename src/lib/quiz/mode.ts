/** How a quiz host wants the shared question screen to behave (spec: Modes). */
export type QuizClock = { kind: "up" } | { kind: "down"; baseSeconds: number } | { kind: "none" };

export type QuizMode = {
  /** "locked" is read-only review or preview. */
  grading: "instant" | "end" | "locked";
  clock: QuizClock;
  /** Only students with a cohort or 1:1 tutor see "Send to tutor" (under the explanation). */
  showTutorFlag: boolean;
  canBookmark: boolean;
  /** A Hint button before the answer is in (practice only; an answer after a hint does not count
   *  toward a skill's level). Off in exams, the diagnostic, review and the daily challenge. */
  hints: boolean;
};

export type HostKind =
  | "skill"
  | "catalog"
  | "daily"
  | "diagnostic"
  | "timed"
  | "held"
  | "review"
  | "preview";

export function modeFor(
  host: HostKind,
  opts: { baseSeconds?: number; hasTutor: boolean; hints?: boolean }
): QuizMode {
  switch (host) {
    case "skill":
    case "catalog":
    case "daily":
      return {
        grading: "instant",
        clock: { kind: "up" },
        showTutorFlag: opts.hasTutor,
        canBookmark: true,
        hints: opts.hints ?? host !== "daily",
      };
    case "diagnostic":
    case "timed": {
      if (!opts.baseSeconds || opts.baseSeconds <= 0)
        throw new Error("A countdown host needs baseSeconds");
      return {
        grading: "end",
        clock: { kind: "down", baseSeconds: opts.baseSeconds },
        showTutorFlag: opts.hasTutor,
        canBookmark: true,
        hints: false,
      };
    }
    // a mistake set: no clock, and nothing says correct or missed until all of it is handed in
    case "held":
      return {
        grading: "end",
        clock: { kind: "none" },
        showTutorFlag: opts.hasTutor,
        canBookmark: true,
        hints: false,
      };
    case "review":
      return {
        grading: "locked",
        clock: { kind: "none" },
        showTutorFlag: opts.hasTutor,
        canBookmark: true,
        hints: false,
      };
    case "preview":
      return {
        grading: "locked",
        clock: { kind: "none" },
        showTutorFlag: false,
        canBookmark: false,
        hints: false,
      };
  }
}
