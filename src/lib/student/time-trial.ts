/*
 * Time trials: one to three skills, a domain or a section against the clock (founder, 2026-12-22).
 * The first round is at the real SAT's time; passed, the next is at 0.9 of it, then 0.8, one after
 * another. A round is passed only when accuracy holds and every question is answered in time. Pure, so the server, the result screen and the tests share
 * one rule.
 */
import { SECTION_SHAPE, type Section } from "@/lib/assembler/forms";

export type TrialSection = Section;

/** The real SAT module each round is timed against: one module's questions and minutes, from the
 *  full-length assembler (Digital SAT: Reading and Writing 27 in 32 minutes, Math 22 in 35). */
export const TRIAL_MODULE: Record<TrialSection, { questions: number; seconds: number }> = {
  reading: {
    questions: SECTION_SHAPE.reading.perModule,
    seconds: SECTION_SHAPE.reading.minutes * 60,
  },
  math: { questions: SECTION_SHAPE.math.perModule, seconds: SECTION_SHAPE.math.minutes * 60 },
};

/** Questions in a trial of one, two or three skills, and of a domain (founder, 2026-12-22: "at least 15 to
 *  20"). A section's is a whole module. */
export const TRIAL_QUESTIONS = { skills: [15, 16, 18], domain: 20 } as const;

/** Late answers still land: a round counts as over this long after its limit (a submit sent at 0:00
 *  that is still on its way). */
export const TRIAL_GRACE_MS = 5_000;

export const TRIAL_START = 1;
export const TRIAL_STEP = 0.1;
export const TRIAL_FLOOR = 0.8;

/*
 * "Accuracy holds" (founder, 2026-11-12): faster must not cost accuracy, judged against the
 * student's own accuracy, not a fixed bar ("you're not gonna have 80% accuracy if you're scoring
 * 1100"), and never under half right. The baseline is the student's accuracy on the trial's own
 * skills (2026-12-22), or in the section until there are enough answers on them, when untimed (catalog practice,
 * Daily 10, practice sets, Domain quizzes) and on the diagnostic and full-length tests. With thin
 * history it is 80%. A round holds at the baseline minus a small tolerance. A miss keeps the pace.
 */
/** Baseline with too little history (founder: "by default ... 80%"). */
export const BASELINE_DEFAULT = 0.8;
/** FOUNDER DECISION: fewer answers than this in the section and the default applies. */
export const BASELINE_MIN_ANSWERS = 30;
/** FOUNDER DECISION: the baseline reads the newest this-many answers... */
export const BASELINE_WINDOW_ANSWERS = 100;
/** ...from the last this-many days. */
export const BASELINE_WINDOW_DAYS = 90;
/** Answers in the trial's own skills that are enough to judge it by those skills alone. */
export const BASELINE_MIN_SKILL_ANSWERS = 10;
/** FOUNDER DECISION, 2026-12-22: "a hard bottom": no round is passed with less than half right. */
export const ACCURACY_LEAST = 0.5;
/** FOUNDER DECISION: a round holds at the baseline minus this many points. */
export const ACCURACY_TOLERANCE = 0.05;

/** Two decimals, so repeated steps never drift (0.7999999999999999). */
const two = (n: number) => Math.round(n * 100) / 100;

export const trialSectionTitle = (section: TrialSection) => SECTION_SHAPE[section].title;

/** What a student sees of the pace (founder, 2026-12-22: "never tell them 1×, 0.9×, 0.8×"): Level 1 at
 *  the SAT's own time, Level 2 and Level 3 each with less time a question. */
export const TRIAL_LEVELS = Math.round((TRIAL_START - TRIAL_FLOOR) / TRIAL_STEP) + 1;
export const trialLevel = (multiplier: number) =>
  Math.min(TRIAL_LEVELS, Math.max(1, Math.round((TRIAL_START - multiplier) / TRIAL_STEP) + 1));

/** "68%" for the screen. */
export const formatPercent = (share: number) => `${Math.round(share * 100)}%`;

/** Seconds on the clock: the real per-question pace, times the round's multiplier. */
export function trialSeconds(
  section: TrialSection,
  multiplier: number,
  questions = TRIAL_MODULE[section].questions
): number {
  const perQuestion = TRIAL_MODULE[section].seconds / TRIAL_MODULE[section].questions;
  return Math.round(perQuestion * questions * multiplier);
}

/** The student's own accuracy in a section, the yardstick for every round. */
export type TrialBaseline = {
  accuracy: number;
  /** "history" from the student's answers, "default" (80%) with too few. */
  basis: "history" | "default";
  /** Answers it was read from. */
  sample: number;
};

export type BaselineAnswer = {
  section: TrialSection;
  correct: boolean;
  at: string | number;
  /** One of the skills, where it was looked up. */
  skill72?: string;
};

/** From the newest BASELINE_WINDOW_ANSWERS answers of the last BASELINE_WINDOW_DAYS: those on `skillIds`
 *  when there are enough of them, else the section's. */
export function baselineAccuracy(
  section: TrialSection,
  answers: readonly BaselineAnswer[],
  nowMs = Date.now(),
  skillIds: readonly string[] = []
): TrialBaseline {
  const since = nowMs - BASELINE_WINDOW_DAYS * 86_400_000;
  const time = (at: string | number) => (typeof at === "number" ? at : Date.parse(at));
  const inTime = answers
    .filter((a) => a.section === section && time(a.at) >= since && time(a.at) <= nowMs)
    .sort((a, b) => time(b.at) - time(a.at));
  const own = inTime.filter((a) => a.skill72 && skillIds.includes(a.skill72));
  const enough = own.length >= BASELINE_MIN_SKILL_ANSWERS;
  const recent = (enough ? own : inTime).slice(0, BASELINE_WINDOW_ANSWERS);
  if (!enough && recent.length < BASELINE_MIN_ANSWERS)
    return { accuracy: BASELINE_DEFAULT, basis: "default", sample: recent.length };
  const right = recent.filter((a) => a.correct).length;
  return { accuracy: right / recent.length, basis: "history", sample: recent.length };
}

/** The accuracy a round needs to hold: the baseline minus the tolerance, and at least half. */
export const accuracyBar = (baseline: TrialBaseline) =>
  two(Math.max(ACCURACY_LEAST, baseline.accuracy - ACCURACY_TOLERANCE));

/** One plain line naming the bar, for the intro and the result. */
export function barLine(baseline: TrialBaseline): string {
  const bar = formatPercent(accuracyBar(baseline));
  return baseline.basis === "history"
    ? `Keep at least ${bar} right. Your untimed accuracy is ${formatPercent(baseline.accuracy)}.`
    : `Keep at least ${bar} right. That's our starting bar until you have ${BASELINE_MIN_ANSWERS} untimed answers in this section.`;
}

export const accuracyHolds = (accuracy: number, baseline: TrialBaseline) =>
  accuracy >= accuracyBar(baseline);

/** Where the student stands in one section before a round. */
export type TrialStanding = { round: number; multiplier: number };

export const FIRST_STANDING: TrialStanding = { round: 1, multiplier: TRIAL_START };

/** What a round was started with: its pace and the baseline frozen for it. */
export type TrialStart = TrialStanding & { baseline: TrialBaseline };

export const DEFAULT_BASELINE: TrialBaseline = {
  accuracy: BASELINE_DEFAULT,
  basis: "default",
  sample: 0,
};

/** One finished round, as stored with the run's result. */
export type TrialRoundResult = {
  section: TrialSection;
  round: number;
  multiplier: number;
  baseline: TrialBaseline;
  /** The accuracy this round needed. */
  bar: number;
  limitSeconds: number;
  elapsedSeconds: number;
  correct: number;
  answered: number;
  questions: number;
  accuracy: number;
  held: boolean;
  /** The clock ran out before every question had an answer. */
  timeUp: boolean;
  nextMultiplier: number;
  /** At least half was answered, so it is a finished task: it checks off the plan's trial and keeps the
   *  streak. Not said on a round from before the rule (founder, 2026-12-29), which keeps what it gave. */
  counted?: boolean;
};

/** Whether enough of a time trial was answered for it to count as done: half of its questions or more. */
export const halfAnswered = (answered: number, questions: number) =>
  answered > 0 && answered * 2 >= questions;

/** Scores a round. Unanswered questions count as missed, so a round cut short by time-up
 *  scores what was answered, and is never passed. Held: the next pace. Missed: the same pace. */
export function scoreRound(input: {
  section: TrialSection;
  start: TrialStart;
  limitSeconds: number;
  elapsedSeconds: number;
  correct: number;
  answered: number;
  questions: number;
}): TrialRoundResult {
  const { start } = input;
  const questions = Math.max(0, Math.round(input.questions));
  const correct = Math.min(questions, Math.max(0, Math.round(input.correct)));
  const answered = Math.min(questions, Math.max(correct, Math.round(input.answered)));
  const accuracy = questions ? correct / questions : 0;
  const elapsed = Math.min(input.limitSeconds, Math.max(0, Math.round(input.elapsedSeconds)));
  const timeUp = answered < questions && elapsed >= input.limitSeconds;
  const held = questions > 0 && !timeUp && accuracyHolds(accuracy, start.baseline);
  return {
    section: input.section,
    round: start.round,
    multiplier: two(start.multiplier),
    baseline: start.baseline,
    bar: accuracyBar(start.baseline),
    limitSeconds: input.limitSeconds,
    elapsedSeconds: elapsed,
    correct,
    answered,
    questions,
    accuracy,
    held,
    timeUp,
    nextMultiplier: held
      ? Math.max(TRIAL_FLOOR, two(start.multiplier - TRIAL_STEP))
      : two(start.multiplier),
    counted: halfAnswered(answered, questions),
  };
}

/** A round kept before 2026-12-22 can hold a pace between today's three: it takes the slower one. */
const pace = (multiplier: number) =>
  Math.min(TRIAL_START, Math.max(TRIAL_FLOOR, Math.ceil(two(multiplier) * 10 - 1e-9) / 10));

/** The standing for the next round, from the latest finished round in the section. */
export function nextStanding(
  latest: Pick<TrialRoundResult, "round" | "nextMultiplier"> | null
): TrialStanding {
  if (!latest) return FIRST_STANDING;
  return {
    round: latest.round + 1,
    multiplier: pace(latest.nextMultiplier),
  };
}

/** The standing of one to three skills together: each skill has its own pace, from the newest trial it
 *  was in, and a group runs at the slowest of them, so no skill skips a step. */
export function skillsStanding(
  skillIds: readonly string[],
  /** Finished trials, newest first. */
  past: readonly {
    skillIds: readonly string[];
    trial: Pick<TrialRoundResult, "round" | "nextMultiplier">;
  }[]
): TrialStanding {
  const each = skillIds.map((id) =>
    nextStanding(past.find((p) => p.skillIds.includes(id))?.trial ?? null)
  );
  return {
    round: Math.max(1, ...each.map((e) => e.round)),
    multiplier: Math.max(TRIAL_FLOOR, ...each.map((e) => e.multiplier)),
  };
}

/** "6:05" from seconds. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
