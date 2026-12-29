// The Library's shelves: the skills of the one list (src/lib/skills/ids72.ts) in their sections and domains,
// with the student's own level and question count on each.
import { SKILLS72 } from "@/lib/skills/ids72";

import { IN_PROGRESS, LEVEL_NAMES, STANDINGS, TOP_LEVEL, type Standing } from "@/lib/play/mastery";

/** A skill's level is the metal of its card: Not started, Bronze, Silver, Gold, Platinum. */
export const LEVELS = LEVEL_NAMES;
/** A level's word once an activity in the skill has ended: it has been practiced, so the gray card is In progress,
 *  as the Library says. */
export const practicedLevel = (level: number) => (level === 0 ? IN_PROGRESS : LEVELS[level]);
/** Platinum's place in LEVELS, and every level from it down: the order a ring, a band and a key are read in. */
export const TOP = TOP_LEVEL;
export const TOP_DOWN = LEVELS.map((_, i) => TOP - i);
export const SECTIONS = ["Reading and Writing", "Math"] as const;
export type Section = (typeof SECTIONS)[number];

export interface Skill extends Standing {
  name: string;
  tests: string;
  /** How many questions the Library holds for this skill. */
  questions: number;
}
export interface Domain {
  name: string;
  skills: Skill[];
}

/** A stand-in level for each skill, the same on every load, for the design page with no student. */
const standIn = (d: number, s: number) =>
  [3, 2, 4, 1, 0, 2, 3, 1, 2, 0, 3, 1][(d * 5 + s * 3) % 12];

/** Every place a skill can stand, the best first, each with the level its card shows: Not started and In progress are
 *  both the gray card, and the small mark of In progress is partly filled. */
export const PLACES = STANDINGS.map((name, i) => ({
  name,
  at: i,
  level: Math.max(0, i - 1),
  tried: name === IN_PROGRESS,
})).reverse();

/** A student's own level and question count for each skill, by name. */
export type SkillFacts = Readonly<Record<string, Standing & { questions: number }>>;

/** The skills in their domains, with the student's levels when given, otherwise the stand-ins. */
export function buildSkills(facts?: SkillFacts): Record<Section, Domain[]> {
  return Object.fromEntries(
    SECTIONS.map((section, k) => {
      const own = SKILLS72.filter((s) => s.section === section);
      return [
        section,
        [...new Set(own.map((s) => s.domain))].map((name, d) => ({
          name,
          skills: own
            .filter((s) => s.domain === name)
            .map((skill, s) => ({
              name: skill.name,
              tests: skill.tests,
              level: facts ? (facts[skill.name]?.level ?? 0) : standIn(d + k * 4, s),
              tried: facts?.[skill.name]?.tried ?? false,
              atRisk: facts?.[skill.name]?.atRisk ?? false,
              questions: facts
                ? (facts[skill.name]?.questions ?? 0)
                : 96 + ((d * 37 + s * 53 + k * 11) % 58),
            })),
        })),
      ];
    })
  ) as Record<Section, Domain[]>;
}

/** The stand-ins: the design page's made-up student. A signed-in student's come from useSkills. */
export const SKILLS = buildSkills();
