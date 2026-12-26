/*
 * A student's level on one skill: the one rule every screen reads (data audit, 2026-12-04).
 * The quiz (src/lib/play/server/levels72.ts), the student's Library and Progress, the parent and tutor
 * views (src/lib/portal/load.ts) and the school roster (src/lib/school/skills72.ts) all call it, so a
 * level a skill set earns on its ending is the level every screen shows.
 *
 * 1. A saved level first: student_skill72_levels, which the founder's skill set and Daily 10 rules
 *    write (src/lib/play/mastery.ts).
 * 2. With none saved, the bridge (src/lib/portal/skill-bridge.ts): the average level of the skill's
 *    practiced sub-skills, each from the student's answers by the older rule
 *    (src/lib/student/levels.ts). Why: a skill gets a saved level only when a set or Daily 10 in it
 *    finishes. Answers given before that table existed, or in activities that save no level (Endless,
 *    reviews, skill practice), would otherwise read Not started.
 *
 * Pure: safe on the server and in the browser.
 */
import type { SkillLevel } from "@/components/portal/skill-levels";
import { bridgedLevel, type PortalLevel } from "@/lib/portal/skill-bridge";
import { clampLevel72 } from "@/lib/play/mastery";
import { currentSkillId, endedInto } from "./ids72";

/** Saved levels by Library skill id, as stored (0 to 4), or as read with their set counts. */
export type Saved72 = ReadonlyMap<string, number | { level: number }>;

/** Sub-skill levels by sub-skill id, from the student's answers (absent: not practiced). */
export type SubLevels = ReadonlyMap<string, SkillLevel> | Readonly<Record<string, SkillLevel>>;

/** One skill's level: saved first, else the bridge. */
export function level72(skillId: string, saved: Saved72, subLevels: SubLevels): PortalLevel {
  const id = currentSkillId(skillId);
  // a level saved under a skill that has ended counts for the one that carries on for it: the higher wins
  const levels = [id, ...endedInto(id)]
    .map((from) => saved.get(from))
    .map((row) => (typeof row === "number" ? row : row?.level))
    .filter((level): level is number => typeof level === "number" && Number.isFinite(level));
  if (levels.length) return clampLevel72(Math.max(...levels));
  return bridgedLevel(id, subLevels);
}
