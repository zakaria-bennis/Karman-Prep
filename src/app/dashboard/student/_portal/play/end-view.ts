// What every activity's ending is told about how it went (overnight build, 2026-11-22). The player
// (PlayLayer.tsx) builds one from the finished run; the ending (ActivityEnd.tsx) draws it. One
// family for every activity: the student's character in a ring at the left, each answer at the
// right, the coins flying up into the corner, one green button for the next step.
//
// Pure types, safe on the client and the server.

import type { Level72 } from "@/lib/play/types";

export type Activity =
  | "set" // a skill set: 8 questions on one of the skills; or a Domain quiz, across its skills
  | "daily" // the Daily 10
  | "endless" // endless mode: three hearts, as long as it lasts
  | "trial" // a time trial (skill, domain or section)
  | "challenge" // the two challenge questions of the day
  | "strategy" // a strategy quiz (the compass), at most five questions
  | "review"; // reviewing mistakes

/** 0 Not started, 1 Bronze, 2 Silver, 3 Gold, 4 Platinum. */
export type Level = Level72;

/** What a run did to a skill's level. `risk`, with the level the same: at risk since this run, or safe again. */
export type LevelMove = { skill: string; from: Level; to: Level; risk?: "at" | "saved" };

export type EndAnswer = {
  ok: boolean;
  /** A miss put right with a Second chance (skill sets only): it counts as right for the level. */
  rescued?: boolean;
  /** A spaced review of a skill that was due (Daily 10). */
  review?: boolean;
  /** When they last answered it before, if that was a miss: the row shows that day beside today (ThenNow.tsx). */
  missedAt?: string;
  /** The skill it came from (Daily 10, endless across a domain or section, review). */
  skill?: string;
  /** Seconds spent (time trials; also kept for others). */
  seconds?: number;
};

export type CoinLine = { label: string; coins: number };

export type EndView = {
  activity: Activity;
  /** The name in the chip at the top left: the skill, "Daily 10", "Endless", ... */
  title: string;
  right: number;
  total: number;
  /** How many were answered, where a question can be left blank (a time trial, a mistake set). */
  answered?: number;
  /** Every answer, first to last (endless: the whole run). */
  answers: EndAnswer[];
  /** Coins this activity earned, already multiplied. Banked by the server when the run finished. */
  coins: number;
  /** How they were earned (right answers, finishing, level-ups, streak, first tries, the multiplier). */
  coinLines: CoinLine[];
  /** The balance before these coins (the corner counter starts here and ticks up to wallet+coins). */
  wallet: number;
  /** The challenge multiplier the coins were multiplied by (1 when none). */
  multiplier: number;
  /** The run's coins are kept unpaid (its multiplier could not be read): no coins fly, the counter
   *  stays (play/server/unpaid-coins.ts banks them later). */
  unpaid?: boolean;

  /** Skill set: the skill's level before and after (its card changes metal when they differ). */
  level?: LevelMove;
  /** Daily 10 and Domain quiz: each skill that moved, up or down, or whose level is at risk or safe again. */
  moves?: LevelMove[];
  /** The streak with today in it: always on the Daily 10, else on the task that keeps today. */
  streak?: { days: number };
  /** Endless: right answers in the run, the best run before it, and whether this one beat it. */
  endless?: { run: number; best: number; newBest: boolean; hearts: number };
  /** Time trial: pace and accuracy. Seconds are whole seconds. */
  trial?: {
    kind: "skill" | "domain" | "section";
    round: number;
    /** This round's time as a share of the real SAT time (1, 0.9 or 0.8). */
    multiplier: number;
    /** The next round's share. */
    next: number;
    /** Time allowed and time taken. */
    limitSeconds: number;
    usedSeconds: number;
    /** The student's average seconds a question, and the real SAT's for the section. */
    pace: number;
    testPace: number;
    /** Right of answered, 0 to 1. */
    accuracy: number;
    /** The accuracy the round needed to step down a notch. */
    bar: number;
    held: boolean;
    timeUp: boolean;
  };
  /** Challenge: the multiplier before and after today. */
  challenge?: { before: number; after: number };
  /** Challenge: each question beside everyone who played it today (challenge-results.ts). */
  results?: ChallengeResultView[];
};

/** One challenge question on the ending: how the student did, and how everyone did. */
export type ChallengeResultView = {
  subject: "Reading and Writing" | "Math";
  ok: boolean;
  /** The student's seconds; null when no time was kept. */
  seconds: number | null;
  /** Null below the fewest players worth showing ("Too few players yet"). */
  crowd: {
    rightPercent: number;
    averageSeconds: number | null;
    /** Every choice in the letters the student saw (a typed answer: the most given), in order. */
    picks: { label: string; percent: number; right: boolean; mine: boolean }[];
  } | null;
};

/** A step onto something with a name: the day's next task, or the next skill. */
export type NextStep = { name: string; minutes?: number; lesson?: boolean; go(): void };

/** What the ending's buttons do. The player passes only the ones that apply. */
export type EndActions = {
  /** What is next on the student's day: the main button of nearly every ending. Null when nothing is
   *  left; left out, the player works it out from the account (nextTask.ts). */
  next?: NextStep | null;
  /** Back to where the activity was started (the skill page, Homework, the Library). */
  done(): void;
  /** The same activity again (another set, another endless run, the next trial round). */
  again?(): void;
  /** Review this activity's mistakes. */
  review?(): void;
  /** Read (later, watch) the skill's lesson. */
  lesson?(): void;
  /** A skill set on this skill (from a strategy quiz or a review). */
  practice?(): void;
  /** Another skill of the same section to work on. */
  nextSkill?: NextStep;
};
