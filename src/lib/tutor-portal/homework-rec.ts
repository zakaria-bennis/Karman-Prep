// Homework after a session, chosen for the tutor to confirm (founder, 2026-11-30: "they should be
// auto-assigning the homework and just asking for confirmation from the tutor if it makes sense",
// from what the session shows and "how performance over the last week has been on their portal").
//
// Rules, in order, over real data only; only the 72 skills can be set, and a skill with homework
// still open is never set twice:
//   1. taught today and still missed this week      "Just taught; 3 of 8 right this week"
//   2. missed most this week (at least 3 answered, under 70% right)   "4 of 11 right this week"
//   3. taught today                                 "Just taught"
//   4. slow this week (well over the SAT's pace)    "Slow this week: 2 min a question"
//   5. cost the most points on the last exam        "Cost 30 points on the last exam"
// Overdue homework comes first for the student, so each overdue set leaves room for one fewer new
// set (never fewer than one). Candidates beyond the picks are kept so a model, when one is
// configured, may choose among them (./status-server.ts); it can never add anything else.
// Pure, so it is unit-tested (homework-rec.test.ts).
import { SKILLS72 } from "@/lib/skills/ids72";

const SECTION = new Map(SKILLS72.map((s) => [s.name, s.section]));

/** The most a session sets: about an hour's homework. */
export const REC_MAX = 3;
/** Candidates kept for a model to choose among. */
export const CANDIDATES_MAX = 6;

/** The SAT's own pace, seconds a question: 32 min for 27 in Reading and Writing, 35 for 22 in Math. */
const PACE = { "Reading and Writing": 71, Math: 95 } as const;

export interface Pick {
  skill: string;
  why: string;
}

export interface WeekAnswer {
  skill: string;
  right: boolean;
  seconds: number | null;
}

interface SkillWeek {
  right: number;
  all: number;
  seconds: number;
  timed: number;
}

function byskill(week: readonly WeekAnswer[]) {
  const by = new Map<string, SkillWeek>();
  for (const a of week) {
    const s = by.get(a.skill) ?? { right: 0, all: 0, seconds: 0, timed: 0 };
    s.all++;
    if (a.right) s.right++;
    if (a.seconds && a.seconds > 0) {
      s.seconds += a.seconds;
      s.timed++;
    }
    by.set(a.skill, s);
  }
  return by;
}

const minutes = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m === 0 ? `${s} s` : s < 10 ? `${m} min` : `${m} min ${s} s`;
};

export function homeworkCandidates(input: {
  taught: readonly string[];
  /** The student's answers in the portal over the last 7 days. */
  week: readonly WeekAnswer[];
  costly: readonly { name: string; points: number }[];
  /** Titles of homework already set and not done (a skill's homework is titled with its name). */
  open: readonly string[];
}): Pick[] {
  const out: Pick[] = [];
  const take = (skill: string, why: string) => {
    if (
      out.length < CANDIDATES_MAX &&
      SECTION.has(skill) &&
      !input.open.includes(skill) &&
      !out.some((p) => p.skill === skill)
    )
      out.push({ skill, why });
  };
  const week = byskill(input.week);
  const score = (skill: string) => {
    const w = week.get(skill);
    return w ? `${w.right} of ${w.all} right this week` : null;
  };
  const weak = (skill: string) => {
    const w = week.get(skill);
    return !!w && w.all >= 3 && w.right / w.all < 0.7;
  };

  input.taught.filter(weak).forEach((s) => take(s, `Just taught; ${score(s)}`));
  [...week.entries()]
    .filter(([s]) => weak(s))
    .sort(([, a], [, b]) => a.right / a.all - b.right / b.all || b.all - a.all)
    .forEach(([s]) => take(s, score(s)!));
  input.taught.forEach((s) => take(s, "Just taught"));
  [...week.entries()]
    .map(([s, w]) => ({ s, avg: w.timed >= 3 ? w.seconds / w.timed : 0 }))
    .filter(({ s, avg }) => {
      const pace = PACE[SECTION.get(s) as keyof typeof PACE];
      return pace && avg > pace * 1.4;
    })
    .sort((a, b) => b.avg - a.avg)
    .forEach(({ s, avg }) => take(s, `Slow this week: ${minutes(avg)} a question`));
  input.costly.forEach((c) => take(c.name, `Cost ${c.points} points on the last exam`));
  return out;
}

/** How many new sets to add, leaving room for overdue ones. */
export const roomFor = (overdue: number) => Math.max(1, REC_MAX - overdue);

/** The picks: the first candidates, or the ones a model chose among them (never anything else). */
export function choosePicks(
  candidates: readonly Pick[],
  overdue: number,
  chosen?: readonly number[] | null
): Pick[] {
  const room = roomFor(overdue);
  const valid = (chosen ?? []).filter(
    (i, n, all) => Number.isInteger(i) && i >= 0 && i < candidates.length && all.indexOf(i) === n
  );
  return (valid.length > 0 ? valid.map((i) => candidates[i]) : candidates).slice(0, room);
}

/** The picks of a draft kept earlier: exactly what was ticked then, none included, less what has been
 *  set since. The kept words name them, so what is ticked must never differ from them. */
export const keptPicks = (candidates: readonly Pick[], kept: readonly string[]): Pick[] =>
  kept.flatMap((skill) => candidates.find((c) => c.skill === skill) ?? []);
