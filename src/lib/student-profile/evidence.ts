// What the student profile reads of one answered question (design: docs/superpowers/specs/2026-12-22-student-
// profile-design.md). study-plan/answers.ts gathers it; nothing here touches the database.
import type { TypedMistake } from "./typed";

export interface Path {
  /** Working time before the first pick or cross-out, in ms. */
  firstMs: number | null;
  /** Every choice picked, in order, with the working time at which it was. */
  picks: readonly { choice: string; at: number }[];
  /** Choices left crossed out at the end. */
  crossed: readonly string[];
}

/** One question, answered or left blank, from a quiz or a full-length exam. */
export interface PlanAnswer {
  skillId: string;
  /** The bank's question; none for "Try one like it". */
  questionId?: string;
  /** YYYY-MM-DD. */
  day: string;
  /** 1 to 7. */
  difficulty: number;
  ok: boolean;
  /** Working time, away time left out where the browser told it. */
  seconds: number;
  /** Seconds a question like it usually takes (src/lib/exams/pacing.ts). */
  expected: number;
  /** They first picked the right answer and changed it. */
  changed?: boolean;
  /** They first picked a wrong answer and changed it to the right one. */
  mended?: boolean;
  /** Typed in, not picked from four. */
  typed?: boolean;
  /** What a wrong typed answer looks like, when it looks like anything. */
  mistake?: TypedMistake;
  blank?: boolean;
  path?: Path;
  /** The right choice, for reading the path. */
  key?: string;
  /** The sitting it came in: its place there, how many it held, and whether a clock was running. */
  sitting?: { id: string; place: number; of: number; timed: boolean };
}
