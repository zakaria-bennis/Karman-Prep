// The portal's activities on the quiz-run machinery (overnight build, 2026-11-22, Quiz modes).
// A run started from the portal carries `form.play` (what it is and how it ends) and, once it
// finishes, `result.play` (the Library skill levels it moved, the coins it banked, the endless run).
// Pure types, safe on the client and the server.
import type { CoinActivity } from "@/lib/coins/earn";

/** A skill's level: 0 Not started (In progress once it was answered), 1 Bronze, 2 Silver, 3 Gold, 4 Platinum. */
export type Level72 = 0 | 1 | 2 | 3 | 4;

export type PlayMode = "set" | "daily" | "endless" | "review" | "trial";

/** Where an endless run draws from. */
export type PlayScope =
  | { kind: "skill"; skillId: string }
  | { kind: "domain"; domain: string }
  | { kind: "section"; section: "Reading and Writing" | "Math" };

/** What a time trial is on: any of those, or two or three skills of one section together. */
export type TrialScope = PlayScope | { kind: "skills"; skillIds: string[] };

export type PlayForm = {
  mode: PlayMode;
  /** The Library skill a skill set or a skill's endless run, trial or review is on. */
  skillId?: string;
  scope?: TrialScope;
  /** Skill set: started easier or harder than the level asks, by the study plan. */
  aim?: "easier" | "harder";
  /** Endless: misses that end the run. */
  hearts?: number;
  /** Each question's Library skill (and domain), for the levels, the coins and endless's picking. */
  skills?: Record<string, { s: string; d: string }>;
  /** From the student's plan when it started: core plans read only the fixed set (no generated questions). False,
   *  a wider plan began it, and it can be finished after that plan ends (assembler/begun-run.ts). */
  practiceSet?: boolean;
  /** Daily 10: the questions that are spaced reviews of due skills (src/lib/play/reviews.ts). */
  reviews?: string[];
  /** Endless: how much each skill is leaned on (weaker skills more), by Library skill id. */
  weights?: Record<string, number>;
  /** Skill sets: the question put right with a Second chance (one a set). Set only together with
   *  spending the pass (portal_spend_second_chance), so it always means paid. */
  rescued?: string;
};

export type PlayAnswer = {
  questionId: string;
  /** The Library skill's name. */
  skill: string;
  ok: boolean;
  rescued?: boolean;
  /** A spaced review of a due skill (Daily 10). */
  review?: boolean;
  /** The student's last answer to it before this run was a miss, given then. Absent when it was right, or there was
   *  none. */
  missedAt?: string;
  seconds: number;
};

export type PlayCoins = {
  total: number;
  lines: { label: string; coins: number }[];
  multiplier: number;
  /** The coin balance before this run's coins were banked. */
  walletBefore: number;
  /** The multiplier could not be read when the run finished: nothing was banked or shown, and these
   *  lines (at x1) are banked later under the run's key at the multiplier of `day`
   *  (play/server/unpaid-coins.ts), then cleared. */
  unpaid?: {
    day: string;
    source: CoinActivity;
    lines: { label: string; coins: number }[];
    /** A Second chance's level up while the multiplier is still unread: banked later under its own
     *  key (`run:<id>:second-chance`) at the same day's multiplier. */
    secondChance?: { label: string; coins: number }[];
    /** A Daily 10 whose streak could not be read: its streak line is worked out for this day when
     *  the coins are paid. */
    streakDay?: string;
    /** The questions answered before could not be read: each right answer at its full coins, shrunk
     *  for the repeats when the coins are paid. `lines` then has no line for right answers. */
    right?: { questionId: string; coins: number }[];
  };
};

export type PlayResult = {
  mode: PlayMode;
  answers: PlayAnswer[];
  coins: PlayCoins;
  /** Skill set: the Library skill's level before and after. */
  level?: { skillId: string; skill: string; from: Level72; to: Level72 };
  /** Daily 10 and Domain quiz: every Library skill that moved. */
  moves?: { skillId: string; skill: string; from: Level72; to: Level72 }[];
  /** The skills whose level is at risk since this run, or safe again with it (src/lib/play/mastery.ts). */
  risks?: { skillId: string; skill: string; level: Level72; now: "at" | "saved" }[];
  /** Endless: right answers in the run, and the best run before it. */
  endless?: { run: number; best: number; hearts: number };
  /** Daily 10: the streak with today in it (src/lib/student/streak.ts). */
  streak?: { days: number };
  /** Skill set: the question a Second chance put right, once its level and coins are in this result
   *  (play/server/second-chance.ts). */
  rescued?: string;
};
