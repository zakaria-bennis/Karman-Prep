// How the skills' levels move (founder, 2026-11-14 and 2026-11-15). Pure, shared by the server and
// the tests.
//
// Skill sets: every skill starts at Not started and moves up one level at a time. Within one skill set
// of 8 questions, a run of right answers in a row moves it up: 3 in a row to Bronze, 4 to
// Silver, 5 to Gold, 6 to Platinum. One level a set, and only a set of all 8, finished, counts. An answer
// put right with a Second chance counts as right; an answer given with a hint does not.
//
// Bronze is always earned (founder, 2026-12-25: "Yes, earn Bronze"): a skill that was tried and has no 3 in a row yet
// stays at level 0 and is called In progress.
//
// The Daily 10 is Karman's version of Khan Academy's Mastery Challenge (founder, 2026-11-14): it
// levels several skills up and keeps skills topped up. A skill whose questions were all right moves up one level, as
// far as Silver: "Gold is earned in a skill set" (founder, 2026-12-29), and so is Platinum, since one right answer in a
// mixed ten is not five in a row. A skill already Gold or Platinum keeps its level.
// A miss warns first (founder, 2026-12-25: "Warn first"): the card keeps its level and is at risk; a miss the next time
// that skill comes up in a Daily 10 takes it down one, never below Bronze. A right answer clears the warning, and so
// does a set with the run that earns the level again. One change a skill a Daily 10.
import type { Level72 } from "./types";

/** Questions in a full skill set (founder, 2026-11-18). A shorter one (a Free plan's last questions) is practice: it moves no level. */
export const SET_SIZE = 8;

/** Right answers in a row, within one set, that reach each level (index = the level reached). */
export const RUN_TO_REACH: readonly number[] = [0, 3, 4, 5, 6];

/** Each level is the metal of the skill's card (founder, 2026-12-24). Every page and email names them from here. */
export const LEVEL_NAMES = ["Not started", "Bronze", "Silver", "Gold", "Platinum"] as const;

/** Level 0 once the student has answered in it. */
export const IN_PROGRESS = "In progress";
/** Where a skill stands, as every page and email says it. */
export type Standing = { level: number; tried?: boolean; atRisk?: boolean };
export const standingOf = ({ level, tried, atRisk }: Standing): string => {
  const name = LEVEL_NAMES[clampLevel72(level)];
  return level === 0 && tried ? IN_PROGRESS : level > 1 && atRisk ? `${name}, at risk` : name;
};
/** The six places a skill can stand, the lowest first, and how many of these skills stand in each. */
export const STANDINGS = [LEVEL_NAMES[0], IN_PROGRESS, ...LEVEL_NAMES.slice(1)] as const;
const placeOf = ({ level, tried }: Standing) => (level === 0 ? (tried ? 1 : 0) : level + 1);
export const placeName = (s: Standing): string => STANDINGS[placeOf(s)];
/** Only where it stands, of a skill. */
export const standOf = ({ level, tried, atRisk }: Standing): Standing => ({ level, tried, atRisk });
export const standingCounts = (skills: readonly Standing[]): number[] =>
  STANDINGS.map((_, i) => skills.filter((s) => placeOf(s) === i).length);

/** Platinum: what every skill is climbing to (founder, 2026-12-24). */
export const TOP_LEVEL = 4;
/** Gold: known well enough that the study plan and the next set go to a weaker skill first. Platinum is there for
 *  the student to go on to, and never holds a weaker skill back. */
export const STRONG_LEVEL = 3;

/** Silver: as far as a Daily 10 lifts a skill (founder, 2026-12-29). */
export const DAILY_TOP_LEVEL = 2;

export const clampLevel72 = (n: number): Level72 =>
  Math.max(0, Math.min(TOP_LEVEL, Math.round(Number.isFinite(n) ? n : 0))) as Level72;

/** The longest run of answers that count as right, in order. */
export function bestRun(answers: readonly { ok: boolean; rescued?: boolean; hint?: boolean }[]) {
  let run = 0;
  let best = 0;
  for (const a of answers) {
    run = (a.ok || a.rescued) && !a.hint ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** A set's saved answers as the level rule reads them, in order: right, put right with the Second
 *  chance (`rescuedId`), or given with the hint open (which never counts toward the run). */
export function setAnswersOf(
  rows: readonly { questionId: string; isCorrect: boolean; usedHint: boolean }[],
  rescuedId?: string
): { ok: boolean; rescued: boolean; hint: boolean }[] {
  return rows.map((r) => ({
    ok: r.isCorrect,
    rescued: !!rescuedId && r.questionId === rescuedId,
    hint: r.usedHint,
  }));
}

/** A finished skill set's move: up one level when its best run reaches the next level's mark. */
export function setMove(
  from: Level72,
  answers: readonly { ok: boolean; rescued?: boolean; hint?: boolean }[],
  complete: boolean,
  /** An easier set from the study plan never makes a skill Gold or Platinum. */
  aim?: "easier" | "harder"
): { from: Level72; to: Level72; run: number; needed: number; clears: boolean } {
  const run = bestRun(answers);
  const needed = RUN_TO_REACH[Math.min(TOP_LEVEL, from + 1)];
  const up = complete && from < (aim === "easier" ? 2 : TOP_LEVEL) && run >= needed;
  // a card at risk is safe again once the run that earned its level is there again (an easier set never earns Gold)
  const clears =
    up || (complete && run >= RUN_TO_REACH[from] && !(aim === "easier" && from > 2) && from > 0);
  return { from, to: (up ? from + 1 : from) as Level72, run, needed, clears };
}

/** What a Daily 10 does to one skill: its level, and whether it is at risk after it. */
export type DailyChange = {
  skillId: string;
  from: Level72;
  to: Level72;
  /** At risk from now on; or safe again, the level kept. */
  risk?: "at" | "saved";
};

/** A finished Daily 10's changes, by skill (only skills that changed). `earned`: whether a skill at level 0 has its 3
 *  right in a row with this ten in it. */
export function dailyMoves(
  levelOf: (skillId: string) => Level72,
  answers: readonly { skillId: string; ok: boolean }[],
  {
    atRisk = () => false,
    earned = () => false,
  }: { atRisk?: (skillId: string) => boolean; earned?: (skillId: string) => boolean } = {}
): DailyChange[] {
  const bySkill = new Map<string, boolean[]>();
  for (const a of answers) bySkill.set(a.skillId, [...(bySkill.get(a.skillId) ?? []), a.ok]);
  const out: DailyChange[] = [];
  for (const [skillId, oks] of bySkill) {
    const from = levelOf(skillId);
    const missed = oks.some((ok) => !ok);
    const warned = atRisk(skillId);
    if (from === 0) {
      const three = bestRun(oks.map((ok) => ({ ok }))) >= RUN_TO_REACH[1];
      if (three || (!missed && earned(skillId))) out.push({ skillId, from, to: 1 });
    } else if (missed) {
      if (from === 1) continue;
      out.push(
        warned
          ? { skillId, from, to: (from - 1) as Level72 }
          : { skillId, from, to: from, risk: "at" }
      );
    } else if (warned) out.push({ skillId, from, to: from, risk: "saved" });
    else if (from < DAILY_TOP_LEVEL) out.push({ skillId, from, to: clampLevel72(from + 1) });
  }
  return out;
}

/** Where a set starts and how hard it may get. An easier set never climbs past the skill's usual start. */
export function aimed(usual: number, most: number, aim?: "easier" | "harder") {
  if (aim === "easier")
    return { startDifficulty: Math.max(1, usual - 2), maxDifficulty: Math.max(2, usual) };
  if (aim === "harder") return { startDifficulty: Math.min(most, usual + 2), maxDifficulty: most };
  return { startDifficulty: usual, maxDifficulty: most };
}
