// How coins are earned (founder, 2026-11-20; shared contract 7 of the overnight build). Pure.
//
// His rules: coins come from every right answer, finishing an activity, level-ups, streaks, and the
// challenge multiplier, which multiplies ALL coins earned (capped at x3). Weak skills pay more. The
// brake is shrinking pay for repeats (a repeat is answering the same question again); no daily cap
// and no "no pay for guessing" rule. A steady student earns about 3,000 coins a week.
//
// The first try (founder, 2026-12-29: "Yes, 25 a skill"): each skill pays 25 coins the first time it is
// tried, once for ever, so day one can end with a mystery box. That amount is his. Which skills are still to
// be tried, and paying each one once, is play/server/first-tries.ts.
//
// STAND-INS: every other amount below is mine, not his (he has not set the per-answer amounts, how fast
// repeat pay shrinks, or how coins scale with time trials and endless). They are aimed at about
// 3,000 a week for a steady student once the multiplier has grown (a Daily 10, a skill set and the
// two challenge questions every day come to about 1,000 a week before the multiplier, so about 2,000
// at x2 and 3,100 at x3). Change them here and nowhere else.
//
// The split (founder, 2026-12-02, from the UX audit): most coins follow answers and progress, not showing
// up. Finishing and the streak paid more than half of a Daily 10's coins (52 to 62%); expected rewards for
// finishing are the kind the research finds can backfire (Deci, Koestner and Ryan 1999). So answers pay a
// little more, level-ups more, and finishing and the streak less; the week's total stays about the same.

import { SET_SIZE, TOP_LEVEL } from "@/lib/play/mastery";

export type CoinActivity =
  | "skill-set"
  | "daily-ten"
  | "endless"
  | "time-trial"
  | "challenge"
  | "strategy"
  | "review";

export const COIN_STAND_INS = {
  /** A right answer; a hard one (difficulty 5 to 7) pays more. */
  right: 5,
  rightHard: 7,
  /** By the skill's level when it was answered: Not started, Bronze, Silver, Gold (Platinum pays as Gold). */
  weak: [1.5, 1.5, 1.25, 1] as readonly number[],
  /** The same question answered again: the first time pays in full, then a half, a quarter, a tenth. */
  repeat: [1, 0.5, 0.25, 0.1] as readonly number[],
  /** Finishing the activity. */
  finish: {
    "skill-set": 10,
    "daily-ten": 10,
    endless: 10,
    "time-trial": 10,
    challenge: 10,
    strategy: 10,
    review: 10,
  } as Record<CoinActivity, number>,
  /** An endless run pays its finishing coins only from this many answers. */
  endlessFinishFrom: 10,
  /** Each level a skill gains. */
  levelUp: 60,
  /** The streak, paid with the Daily 10: this much a day, up to the cap. */
  streakPerDay: 2,
  streakCap: 20,
} as const;

/** A skill's first try, before the multiplier. */
export const FIRST_TRY_COINS = 25;

export const MAX_MULTIPLIER = 3;

export type EarnAnswer = {
  ok: boolean;
  /** 1 to 7. */
  difficulty: number;
  /** The skill's level (0 to 3) when the activity started. */
  level: number;
  /** How many times the student answered this question before (in earlier activities). */
  before: number;
};

export type EarnInput = {
  activity: CoinActivity;
  answers: readonly EarnAnswer[];
  /** False when it does not count as finished: a time trial with fewer than half its questions answered. */
  finished?: boolean;
  /** Levels gained by skills (a skill set's level-up, a Daily 10's moves up). */
  levelsUp: number;
  /** Daily 10: the streak, today included. */
  streakDays?: number;
  /** The challenge multiplier, 1 to 3. */
  multiplier: number;
};

export type Earned = {
  total: number;
  lines: { label: string; coins: number }[];
  multiplier: number;
};

const round = (n: number) => Math.round(n);

/** The line every right answer of an activity is added into. */
export const RIGHT_LABEL = "Right answers";

/** The share a question pays when it was answered `before` times already (the repeat rule). */
export function repeatShare(before: number): number {
  const repeats = COIN_STAND_INS.repeat;
  return repeats[Math.min(repeats.length - 1, Math.max(0, Math.floor(before)))] ?? 0.1;
}

/** What one right answer pays, before the multiplier. */
export function answerCoins(a: EarnAnswer): number {
  if (!a.ok) return 0;
  const base = a.difficulty >= 5 ? COIN_STAND_INS.rightHard : COIN_STAND_INS.right;
  const weak = COIN_STAND_INS.weak[Math.max(0, Math.min(3, Math.round(a.level)))] ?? 1;
  return base * weak * repeatShare(a.before);
}

/** The right answers' line for a run whose repeats could not be read when it finished: each
 *  answer's full coins, shrunk by how often it was answered before. Null when it comes to nothing. */
export function rightLine(
  right: readonly { questionId: string; coins: number }[],
  before: ReadonlyMap<string, number>
): { label: string; coins: number } | null {
  const coins = round(
    right.reduce((n, r) => n + r.coins * repeatShare(before.get(r.questionId) ?? 0), 0)
  );
  return coins > 0 ? { label: RIGHT_LABEL, coins } : null;
}

/** Every coin an activity earns, line by line, multiplied at the end. */
export function coinsFor(input: EarnInput): Earned {
  const lines: { label: string; coins: number }[] = [];
  const right = round(input.answers.reduce((n, a) => n + answerCoins(a), 0));
  if (right > 0) lines.push({ label: RIGHT_LABEL, coins: right });
  const finishes =
    input.finished !== false &&
    (input.activity !== "endless" || input.answers.length >= COIN_STAND_INS.endlessFinishFrom);
  if (finishes && input.answers.length > 0)
    lines.push({ label: "Finished", coins: COIN_STAND_INS.finish[input.activity] });
  if (input.levelsUp > 0)
    lines.push({ label: "Level up", coins: input.levelsUp * COIN_STAND_INS.levelUp });
  if (input.streakDays && input.streakDays > 0) lines.push(streakLine(input.streakDays));
  return withMultiplier(lines, input.multiplier);
}

/** The streak's line on a Daily 10, before the multiplier. */
export function streakLine(days: number): { label: string; coins: number } {
  return {
    label: `${days}-day streak`,
    coins: Math.min(COIN_STAND_INS.streakCap, days * COIN_STAND_INS.streakPerDay),
  };
}

/** The most a skill set can pay at this level: every question hard, new and right, and the level it can lift. The
 *  skill's page said "Up to 120" to everyone, and a set paid 414 (found 2027-01-01). */
export const setPaysUpTo = (level: number, multiplier: number): number =>
  coinsFor({
    activity: "skill-set",
    answers: Array.from({ length: SET_SIZE }, () => ({
      ok: true,
      difficulty: 7,
      level,
      before: 0,
    })),
    levelsUp: level < TOP_LEVEL ? 1 : 0,
    multiplier,
  }).total;

type Line = { label: string; coins: number };
const isMultiplier = (l: Line) => l.label.startsWith("Multiplier ×");
const clamped = (n: number) => Math.max(1, Math.min(MAX_MULTIPLIER, n || 1));

/** Lines earned before the multiplier, with it applied: the total and its own line. A run whose
 *  multiplier could not be read keeps its lines at x1 and is paid later at its day's multiplier
 *  (play/server/unpaid-coins.ts). */
export function withMultiplier(
  lines: readonly { label: string; coins: number }[],
  input: number
): Earned {
  const out = lines.filter((l) => !isMultiplier(l));
  const before = out.reduce((n, l) => n + l.coins, 0);
  const multiplier = clamped(input);
  const total = round(before * multiplier);
  if (total > before)
    out.push({ label: `Multiplier ×${multiplier.toFixed(2)}`, coins: total - before });
  return { total, lines: out, multiplier };
}

const FIRST_TRY = "First try in ";
/** The first tries' line on the ending. */
export const firstTryLine = (skills: number): Line => ({
  label: `${FIRST_TRY}${skills} ${skills === 1 ? "skill" : "skills"}`,
  coins: skills * FIRST_TRY_COINS,
});
export const isFirstTryLine = (l: Line) => l.label.startsWith(FIRST_TRY);

/** What each of `skills` first tries banks with the multiplier in, whole coins that add up to what they
 *  are worth together. */
export function firstTryShares(skills: number, multiplier: number): number[] {
  const upTo = (n: number) => round(n * FIRST_TRY_COINS * clamped(multiplier));
  return Array.from({ length: skills }, (_, i) => upTo(i + 1) - upTo(i));
}

/** A run's coins with its first tries put in: `coins` banked for `skills` of them, multiplier included. */
export function withFirstTries<T extends { total: number; lines: Line[]; multiplier: number }>(
  earned: T,
  { skills, coins }: { skills: number; coins: number }
): T {
  if (!skills) return earned;
  const lines = [...earned.lines.filter((l) => !isMultiplier(l)), firstTryLine(skills)];
  const total = earned.total + coins;
  const added = total - lines.reduce((n, l) => n + l.coins, 0);
  if (added > 0)
    lines.push({ label: `Multiplier ×${clamped(earned.multiplier).toFixed(2)}`, coins: added });
  return { ...earned, total, lines };
}
