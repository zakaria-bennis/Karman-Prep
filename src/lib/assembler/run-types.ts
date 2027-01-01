/* Shared shapes for quiz runs (Daily 10, practice set, Domain quiz, diagnostic,
   time trial). */
import type { RunQuestion } from "./run-cards";
import type { PlayForm, PlayResult } from "@/lib/play/types";
import type { SkillLevel } from "@/lib/levels/rules";
import type { TrialRoundResult, TrialStart } from "@/lib/student/time-trial";
import type { TimedAnswer } from "@/lib/quiz/answer-times";
import type { HintsGiven } from "@/lib/hints/hints";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export type RunKind =
  | "daily-ten"
  | "practice-set"
  | "domain-quiz"
  // the older full-length test: a finished one is still read, an unfinished one is closed (run-store.ts getOwnedRun)
  | "full-test"
  | "diagnostic"
  | "time-trial";

export type RunSectionForm = {
  key: string;
  title: string;
  subject: "reading" | "math";
  /** Countdown seconds for timed sections; null counts up. */
  seconds: number | null;
  /** Fixed questions; for a routed Module 2 this fills in when Module 1 is submitted. */
  questionIds: string[];
  /** Module 2 variants, routed by the right answers in `routeFrom`. */
  variants?: { easier: string[]; harder: string[]; routeFrom: string; route?: "easier" | "harder" };
  /** A break screen comes before this section. */
  breakBefore?: boolean;
};

export type RunForm = {
  title: string;
  /** "instant" grades each answer; "end" grades a whole timed section when it is submitted. */
  grading: "instant" | "end";
  sections: RunSectionForm[];
  /** Practice set: questions are chosen one at a time from the frozen pool. */
  adaptive?: { size: number; skillId: string; startDifficulty: number; maxDifficulty: number };
  /** Time trial: the round, pace and accuracy baseline this run was started with. */
  trial?: TrialStart;
  /** A time trial whose questions are ready behind its placard: its clock has not started. Start puts
   *  the real start on the run and takes this away (time-trial-run.ts, beginTrial). */
  waiting?: true;
  /** Started from the portal (src/lib/play): what it is and how it ends. */
  play?: PlayForm;
  /** Each generated variant in the run and the real question it counts for (variant-source.ts);
   *  absent when the run holds none. Kept when the run is built, so grading never reads. */
  sources?: Record<string, string>;
  /** Level check: each question's skill among the skills (src/lib/skills/ids72.ts), kept when the run
   *  is built, so the result can name skills as the Library does. */
  skills72?: Record<string, string>;
  /** A mistake set handed in: the questions left blank, which are not saved as answers (mistake-set-run.ts). */
  blank?: string[];
};

export type RunResponse = {
  ordinal: number;
  sectionKey: string;
  questionId: string;
  skillId: string;
  difficulty: number;
  studentAnswer: string;
  isCorrect: boolean;
  usedHint: boolean;
  seconds: number;
  answeredAt: string;
  levelBefore: SkillLevel | null;
  levelAfter: SkillLevel | null;
};

export type SkillMove = {
  skillId: string;
  label: string;
  from: SkillLevel;
  to: SkillLevel;
  right: number;
  total: number;
};

export type RunResult = {
  right: number;
  total: number;
  /** A mistake set, which can be handed in with questions left blank: how many were answered. */
  answered?: number;
  /** Per section: right of total. */
  sections: {
    key: string;
    title: string;
    subject: "reading" | "math";
    right: number;
    total: number;
  }[];
  /** Skills touched, most moved first. */
  skills: SkillMove[];
  /** Level check: right of total for each of the skills it asked about (RunForm.skills72). */
  tested72?: { id: string; right: number; total: number }[];
  tokens: number;
  /** Full-length test and diagnostic only: one predicted number per section and a total. */
  predicted?: { reading: number; math: number; total: number };
  /** Daily 10 only. */
  streak?: number;
  /** Time trial only: the round's pace, accuracy and the next round's pace. */
  trial?: TrialRoundResult;
  /** A portal run: the skills' levels it moved, its coins, the endless run (src/lib/play). */
  play?: PlayResult;
  /** Bumped by every write after the run finished (play/server/run-result.ts), so two writers never
   *  overwrite each other. Absent until the first. */
  rev?: number;
};

export type RunRecord = {
  id: string;
  studentId: string;
  kind: RunKind;
  runKey: string;
  scope: string | null;
  form: RunForm;
  /** Every question it may ask: cards, until their words are read (run-questions.ts). */
  snapshots: RunQuestion[];
  sequence: string[];
  startedAt: string;
  completedAt: string | null;
  result: RunResult | null;
  /** Hints opened, by question id. */
  hintsTaken?: Record<string, number>;
};

export type RunReview = StudentQuizReview & { questionId: string };

/** What crosses the action boundary: no answer key before a response is saved. */
export type RunView = {
  id: string;
  kind: RunKind;
  title: string;
  scope: string | null;
  grading: "instant" | "end";
  startedAt: string;
  completedAt: string | null;
  sections: {
    key: string;
    title: string;
    subject: "reading" | "math";
    seconds: number | null;
    total: number;
    breakBefore: boolean;
    done: boolean;
    /** Skill label per question id, for the topic line. */
    topics: Record<string, string>;
    questions: StudentQuizQuestion[];
  }[];
  /** Index of the first section still open; null when the run is finished (or every section is
   *  answered and the finish is being saved). */
  current: number | null;
  /** Every answer is in but the finish is still being saved (another request holds it, or it
   *  failed): the client shows it is busy and asks again (finish-run.ts, viewAfterFinish). */
  finishing?: true;
  reviews: Record<string, RunReview>;
  /** Sent after an answer to a screen that has the questions before this place: they are left out here, with
   *  their reviews, and joined back on the screen (join-view.ts). */
  from?: number;
  /** A timed section under way, opened again: the answers kept so far, not graded (run-picks.ts). */
  picked?: Record<string, TimedAnswer>;
  answered: number;
  total: number;
  result: RunResult | null;
  /** A skill set's question put right by a Second chance (form.play.rescued): a set reopened
   *  after a reload shows it put right and never offers another. */
  rescued?: string;
  /** The open question's hints, when the student has opened any (run-hints.ts): still open after a reload. */
  hints?: Record<string, HintsGiven>;
  /** Time trial: the round's pace and the accuracy it asks for, for its placard; `waiting` until Start. */
  trial?: { multiplier: number; bar: number; waiting?: true };
  /** The server's clock when this view was sent (a time trial's start and resume): the device
   *  measures its offset from it once, so the countdown runs from the server's start. */
  serverNow?: string;
};
