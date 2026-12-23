// What each skill is worth to the plan: its level, why it is missed (the student profile's reading), and how
// many points it could still give. Pure. engine.ts turns it into work.
import { chanceRight } from "@/lib/student-profile/check";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import { profileOf, type Profile } from "@/lib/student-profile/profile";
import type { Reading } from "@/lib/student-profile/skill";
import { weightOf, type StudentNote } from "@/lib/student-memory/notes";
import { SKILLS72 } from "@/lib/skills/ids72";
import { ON_THE_SAT, UNDER } from "./skill-map";

const RECENT = 12;
/** Not known yet, whether it shows as misses or as lucky guesses. */
export const notKnown = (r: Reading | undefined) => r === "gap" || r === "guessing";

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

export function skillsNow(input: {
  levels: Readonly<Record<string, number>>;
  /** Newest first. */
  answers: readonly PlanAnswer[];
  /** Read from the same answers, when it is already at hand. */
  profile?: Profile;
  sets: readonly PlanSet[];
  /** The skills passed at the fastest pace. */
  fastest?: ReadonlySet<string>;
  /** Points each skill's misses cost on the last full-length exam, when there is one. */
  cost?: Readonly<Record<string, number>>;
  /** The mix-ups and gaps still standing, from the tutor and from sessions: they come sooner. */
  noted?: readonly StudentNote[];
}): Record<string, SkillNow> {
  const by = new Map<string, PlanAnswer[]>();
  for (const a of input.answers) by.set(a.skillId, [...(by.get(a.skillId) ?? []), a]);
  const profile = input.profile ?? profileOf(input.answers);
  const out: Record<string, SkillNow> = {};
  for (const s of SKILLS72) {
    const answers = by.get(s.id) ?? [];
    const recent = answers.slice(0, RECENT);
    const level = input.levels[s.id] ?? 0;
    const own = input.sets
      .filter((x) => x.skillId === s.id)
      .sort((a, b) => b.day.localeCompare(a.day));
    const rose = own.findIndex((x) => x.rose);
    const { knows, reading } = profile.skills[s.id];
    // how often they would miss a middle question of it, with luck taken out of what they got right
    const guess = ON_THE_SAT[s.id] * (1 - chanceRight(knows, 4)) * POINTS[s.section];
    const cost = input.cost?.[s.id];
    out[s.id] = {
      level,
      reading,
      answered: answers.length,
      missed: recent.filter((a) => !a.ok).length,
      gain: cost === undefined ? guess : 0.6 * cost + 0.4 * guess,
      flat: rose < 0 ? own.length : rose,
      lastSet: own[0]?.day ?? null,
      ...(input.fastest?.has(s.id) ? { fastest: true } : {}),
    };
  }
  for (const n of new Set(input.noted?.map((x) => x.skillId)))
    if (out[n]) out[n].gain *= weightOf(n, input.noted!);
  // what can move soon counts for more: a skill whose basics are missing waits for them
  for (const s of SKILLS72) {
    const weak = (UNDER[s.id] ?? []).filter((id) => notKnown(out[id].reading));
    if (weak.length) out[s.id].gain *= 0.6;
    // and the simpler skill that several weak ones lean on is the one to mend first
    if (notKnown(out[s.id].reading)) for (const id of weak) out[id].gain *= 1.25;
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
