// What a host hands the one question screen (QuizShell.tsx). Kept apart so the shell stays small.
import type { HintsGiven } from "@/lib/hints/hints";
import type { WorkHost } from "./work/work-state";
import type { ReactNode } from "react";
import type { QuizMode } from "@/lib/quiz/mode";
import type { TimingAccommodation } from "@/lib/quiz/timer";
import type { NoteSignals } from "@/lib/quiz/signals";
import type { AskHost } from "@/components/learn/quiz-shell/explain/ask-state";
import type { ConfidenceBand, StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export type QuizShellProps = {
  mode: QuizMode;
  questions: StudentQuizQuestion[];
  /** Total questions in the section; adaptive sets may know only the first few questions. */
  total?: number;
  attemptKey: string;
  index: number;
  section: string;
  /** What one timed piece is called where the student is: a "module" of an exam, a "round" of a time
   *  trial. It is said on the check page, its button and the way out ("Leave this module?"). */
  unit?: "section" | "module" | "round" | "set";
  topic?: string;
  onNavigate(index: number): void;
  /** Only ever on to the next question: no going back, no jumping (the daily challenge). */
  forwardOnly?: boolean;
  onSelectAnswer?(questionId: string, answer: string | null): void;
  /** How a question was answered (time worked, time away, changes of mind and so on), each time
   *  there is more to keep. The host saves it; nothing waits on it. */
  onSignals?(signals: NoteSignals): void;
  /** The question whose answer was sent and is not heard of yet: it cannot be changed meanwhile. */
  sentId?: string | null;
  /** Each question's answer as the host has it, once it has read them again (the same exam answered on another
   *  device): the screen takes over what differs. */
  answers?: Readonly<Record<string, string | null>>;
  /** "Check your work" opened. */
  onCheck?(): void;
  /** "close": a typed answer that is right but not as the SAT takes it. It was not graded, and the box
   *  asks for it again (src/lib/quiz-session.ts, isCloseAnswer). */
  onSubmit?(questionId: string, answer: string): void | Promise<void | "close">;
  /** "time" when a countdown ran out and the section submitted itself. */
  onFinish?(reason?: "time"): void;
  onExit?(): void;
  /** The host asks before leaving, whichever way the student goes (quiz-flows/use-leave-guard.ts): Exit
   *  only tells it, and its question, while it is up, is drawn here over the page. Null while it is not. */
  asking?: ReactNode;
  /** Exit is waiting on the host (an exam's last save): the Exit controls are busy until it leaves. */
  exiting?: boolean;
  /** The section is on its way to the server: its Submit is busy until it is there. */
  submitting?: boolean;
  reviews: Record<string, StudentQuizReview>;
  startedAtMs?: number;
  /** The clock stands still at this moment, while an answer that did not get through waits to be sent. */
  clockHeldAt?: number;
  accommodation?: TimingAccommodation;
  hasCalculator?: boolean;
  loading?: boolean;
  /** Saved markers by question id (server state the host loaded). */
  saved?: Record<string, "bookmark" | "tutor_flag">;
  /** Each may return a promise; a rejected one puts the marker back and tells the student. */
  onToggleBookmark?(questionId: string, on: boolean): void | Promise<unknown>;
  onFlagForTutor?(questionId: string, note: string): void | Promise<unknown>;
  onRemoveTutorFlag?(questionId: string): void | Promise<unknown>;
  onReportProblem?(questionId: string, note: string): void | Promise<unknown>;
  /** Asks about the question on screen (the bar at the foot of its explanation). The bar shows only
   *  while the server has it on (explain/ask-state.tsx), whatever is passed here. */
  onAsk?: AskHost;
  /** "Check my work" in a math explanation, after a miss (explain/send-ask.ts checkWorkFrom). */
  onCheckWork?: WorkHost;
  /** The student has missed a question like this one already, so after a miss the tutor speaks first. */
  missedBefore?: boolean;
  /** Put under the ask bar, at the foot of the explanation of the question on screen. */
  explanationAfter?: ReactNode;
  /** What the host has to say (an answer or a section that was not sent): under the question, and under
   *  the squares of "Check your work". */
  feedback?: ReactNode;
  /** A calm word from the host, on a strip of its own above the bottom bar: the question gives it the room, so
   *  it covers nothing. */
  notice?: string | null;
  /** The host keeps its own picture behind the glass (the challenge's city), so the shell draws no
   *  landscape of its own. */
  noWorld?: boolean;
  /** The host draws its own clock (Time Trial); the shell shows none and never expires. */
  hideClock?: boolean;
  /** The number on the question's own tile, where it is not its place on the screen (a class going over a
   *  set by accuracy). */
  number?: number;
  /** A second button, beside the primary one. */
  beside?: ReactNode;
  /** Replaces the counter in the bottom bar. */
  progress?: ReactNode;
  /** A completed skill set moved the skill's band (skill practice only). */
  levelUp?: { skill: string; before: ConfidenceBand | null; after: ConfidenceBand } | null;
  onLevelUpDone?(): void;
  /** Shuffles each multiple-choice question's choices in an order fixed by this seed and the
   *  question's id (src/lib/quiz/shuffle.ts): the same student sees the same order every time.
   *  Letters go by place. Everything handed back (onSelectAnswer, onSubmit, onSignals) is in the
   *  question's own letters; reviews come in its own letters too. Typed answers never move. */
  shuffleSeed?: string;
  /** Question ids made by the generator. Pass it only after a server-side admin check: the shell
   *  shows a quiet "Generated" mark on these and never works it out for itself. */
  generated?: Readonly<Record<string, true>>;
  /** Endless: the bottom bar's dots grow from one to ten and older ones scroll back, with the
   *  hearts beside them. `hearts` is how many the run began with, `lost` how many are gone. Pass
   *  `total` as the questions answered plus one. */
  endless?: { hearts: number; lost: number };
  /** Second chances the student holds. After a miss graded in front of them, the explanation
   *  offers one (one a set); `onUse` resolves true once it is spent. */
  rescue?: { left: number; onUse(questionId: string): Promise<boolean> };
  /** The student opened a hint, `count` in all (practice modes; the answer then does not count toward the
   *  skill's level). Resolves with every hint the question has, or null when it did not go through. */
  onHint?(questionId: string, count: number): Promise<HintsGiven | null>;
  /** Hints opened before the page was loaded again, by question id. */
  hintsOpen?: Readonly<Record<string, HintsGiven>>;
  /** Questions already put right with a second chance (their dots show it). */
  rescued?: Readonly<Record<string, true>>;
};
