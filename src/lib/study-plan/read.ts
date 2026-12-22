// Why a student misses (founder, 2026-12-22: "their mistakes, their type of mistakes, what kind of mistakes
// they make, where their weaknesses are"). Pure: a skill's recent answers go in, one reading comes out, and
// how many points the skill could still give. engine.ts turns the reading into work.
import { bandOf, markOf } from "@/lib/exams/pacing";
import { SKILLS72 } from "@/lib/skills/ids72";
import { ON_THE_SAT, UNDER } from "./skill-map";

/** One answered question, from a quiz or a full-length exam. */
export interface PlanAnswer {
  skillId: string;
  /** YYYY-MM-DD. */
  day: string;
  /** 1 to 7. */
  difficulty: number;
  ok: boolean;
  seconds: number;
  /** Seconds a question like it usually takes (src/lib/exams/pacing.ts). */
  expected: number;
  /** They first picked the right answer and changed it. */
  changed?: boolean;
}

export type Reading =
  /** too few answers to say */
  | "unknown"
  /** misses questions at an ordinary pace, the easier ones too */
  | "gap"
  /** right on most, misses the hard ones */
  | "ceiling"
  /** right, but well over the time */
  | "slow"
  /** wrong, and well under the time */
  | "rushing"
  /** had it right and changed it */
  | "doubting"
  /** used to get it, misses it now */
  | "forgot"
  /** on the way up */
  | "shaky"
  /** nothing to mend; one slip is a slip */
  | "fine";

const RECENT = 12;
const ENOUGH = 4;

const rate = (list: readonly PlanAnswer[]) =>
  list.length ? list.filter((a) => a.ok).length / list.length : 1;

/** `answers`: one skill's, newest first. */
export function readingOf(answers: readonly PlanAnswer[]): Reading {
  const recent = answers.slice(0, RECENT);
  const missed = recent.filter((a) => !a.ok);
  if (recent.length < ENOUGH) return missed.length >= 2 ? "gap" : "unknown";
  const right = recent.filter((a) => a.ok);
  const half = (n: number) => n >= 2 && n * 2 >= missed.length;
  const mark = (a: PlanAnswer) => markOf(a.seconds, a.expected, true);
  // well over the time on what they get right: the pace comes first, unless they miss a lot too
  if (
    right.length >= 3 &&
    rate(recent) >= 0.7 &&
    right.filter((a) => mark(a) === "slow").length * 2 >= right.length
  )
    return "slow";
  if (missed.length >= 2) {
    if (half(missed.filter((a) => mark(a) === "fast").length)) return "rushing";
    if (half(missed.filter((a) => a.changed).length)) return "doubting";
    const now = answers.slice(0, 5);
    const then = answers.slice(5, 5 + RECENT);
    if (now.filter((a) => !a.ok).length >= 2 && then.length >= ENOUGH && rate(then) >= 0.8)
      return "forgot";
    const hard = recent.filter((a) => bandOf(a.difficulty) === "hard");
    const rest = recent.filter((a) => bandOf(a.difficulty) !== "hard");
    if (hard.filter((a) => !a.ok).length >= 2 && rest.length >= 3 && rate(rest) >= 0.75)
      return "ceiling";
    if (rate(rest.length ? rest : recent) < 0.6) return "gap";
    if (rate(recent) < 0.75) return "shaky";
  }
  return "fine";
}

/** A finished skill set, for telling when a skill has stopped moving. */
export interface PlanSet {
  skillId: string;
  day: string;
  rose: boolean;
}

export interface SkillNow {
  /** 0 Not started to 3 Proficient. */
  level: number;
  reading: Reading;
  answered: number;
  /** Missed among its recent answers. */
  missed: number;
  /** About how many SAT points the skill could still give. */
  gain: number;
  /** Sets in a row that did not raise its level. */
  flat: number;
  lastSet: string | null;
  /** A time trial with it was passed at the fastest pace (src/lib/student/time-trial.ts). */
  fastest?: boolean;
}

/** Points one more right answer is worth, roughly: a section's 600 points over its questions. */
const POINTS: Record<string, number> = { "Reading and Writing": 600 / 54, Math: 600 / 44 };
/** With few answers a skill is taken to stand where its section does. */
const PRIOR = 4;

export function skillsNow(input: {
  levels: Readonly<Record<string, number>>;
  /** Newest first. */
  answers: readonly PlanAnswer[];
  sets: readonly PlanSet[];
  /** The skills passed at the fastest pace. */
  fastest?: ReadonlySet<string>;
  /** Points each skill's misses cost on the last full-length exam, when there is one. */
  cost?: Readonly<Record<string, number>>;
}): Record<string, SkillNow> {
  const by = new Map<string, PlanAnswer[]>();
  for (const a of input.answers) by.set(a.skillId, [...(by.get(a.skillId) ?? []), a]);
  const missRate = (section: string) => {
    const own = SKILLS72.filter((s) => s.section === section).flatMap((s) => by.get(s.id) ?? []);
    return own.length >= 10 ? 1 - rate(own) : 0.4;
  };
  const usual = new Map(["Reading and Writing", "Math"].map((s) => [s, missRate(s)]));
  const out: Record<string, SkillNow> = {};
  for (const s of SKILLS72) {
    const answers = by.get(s.id) ?? [];
    const recent = answers.slice(0, RECENT);
    const level = input.levels[s.id] ?? 0;
    const own = input.sets
      .filter((x) => x.skillId === s.id)
      .sort((a, b) => b.day.localeCompare(a.day));
    const rose = own.findIndex((x) => x.rose);
    const misses =
      (recent.filter((a) => !a.ok).length + PRIOR * (usual.get(s.section) ?? 0.4)) /
      (recent.length + PRIOR);
    const guess = ON_THE_SAT[s.id] * misses * POINTS[s.section];
    const cost = input.cost?.[s.id];
    out[s.id] = {
      level,
      reading: readingOf(answers),
      answered: answers.length,
      missed: recent.filter((a) => !a.ok).length,
      gain: cost === undefined ? guess : 0.6 * cost + 0.4 * guess,
      flat: rose < 0 ? own.length : rose,
      lastSet: own[0]?.day ?? null,
      ...(input.fastest?.has(s.id) ? { fastest: true } : {}),
    };
  }
  // what can move soon counts for more: a skill whose basics are missing waits for them
  for (const s of SKILLS72) {
    const weak = (UNDER[s.id] ?? []).some((id) => out[id].reading === "gap");
    if (weak) out[s.id].gain *= 0.6;
  }
  return out;
}

/** 700 or more in the section; with a goal under 1350, a total within 50 points of it (founder). */
export function isStrong(
  sectionScore: number | null,
  total: number | null,
  goal: number | null
): boolean {
  if (goal !== null && goal < 1350) return total !== null && total >= goal - 50;
  return sectionScore !== null && sectionScore >= 700;
}
