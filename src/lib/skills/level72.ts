/*
 * A student's level on one skill: the one rule every screen reads (data audit, 2026-12-04).
 * The quiz (src/lib/play/server/levels72.ts), the student's Library and Progress, the parent and tutor
 * views (src/lib/portal/load.ts) and the school roster (src/lib/school/skills72.ts) all call it, so a
 * level a skill set earns on its ending is the level every screen shows.
 *
 * 1. A saved level first: student_skill72_levels, which the founder's skill set and Daily 10 rules
 *    write (src/lib/play/mastery.ts).
 * 2. With none saved, the bridge (src/lib/portal/skill-bridge.ts): the average level of the skill's
 *    practiced sub-skills, each from the skill's OWN answers (own-levels.ts) by the older rule
 *    (src/lib/student/levels.ts): a skill the student never answered in reads Not started, whatever
 *    its neighbors earned (2026-12-28). Why: a skill gets a saved level only when a set or Daily 10 in it
 *    finishes. Answers given before that table existed, or in activities that save no level (Endless,
 *    reviews, skill practice), would otherwise read Not started.
 *
 * Pure: safe on the server and in the browser.
 */
import type { SkillLevel } from "@/components/portal/skill-levels";
import { BRIDGE, bridgedLevel, triedFromSubs, type PortalLevel } from "@/lib/portal/skill-bridge";
import { clampLevel72 } from "@/lib/play/mastery";
import { currentSkillId, endedInto } from "./ids72";

/** Saved levels by Library skill id, as stored (0 to 4), or as read with their set counts. */
export type Saved72 = ReadonlyMap<string, number | { level: number; atRisk?: boolean }>;

/** One skill's sub-skill levels by sub-skill id, from its own answers (own-levels.ts; absent: not practiced). */
export type SubLevels = ReadonlyMap<string, SkillLevel> | Readonly<Record<string, SkillLevel>>;

/** What is saved for a skill: its own row, and those of the skills that ended in it. */
const rowsOf = (id: string, saved: Saved72) =>
  [id, ...endedInto(id)].map((from) => saved.get(from)).filter((row) => row !== undefined);
const levelOf = (row: number | { level: number }) => (typeof row === "number" ? row : row.level);

/** One skill's level: saved first, else the bridge. */
export function level72(skillId: string, saved: Saved72, subLevels: SubLevels): PortalLevel {
  const id = currentSkillId(skillId);
  // a level saved under a skill that has ended counts for the one that carries on for it: the higher wins
  const levels = rowsOf(id, saved).map(levelOf).filter(Number.isFinite);
  if (levels.length) return clampLevel72(Math.max(...levels));
  return bridgedLevel(id, subLevels);
}

/** Whether the student has begun a skill: a saved level, or any answer in it. At level 0 it is then In progress. */
export function tried72(skillId: string, saved: Saved72, subLevels: SubLevels): boolean {
  const id = currentSkillId(skillId);
  return rowsOf(id, saved).length > 0 || triedFromSubs(BRIDGE[id] ?? [], subLevels);
}

/** Whether a skill's level is at risk: missed in the last Daily 10 it came up in (src/lib/play/mastery.ts). Where two
 *  saved rows give the level, one that is safe keeps it safe. */
export function atRisk72(skillId: string, saved: Saved72): boolean {
  const rows = rowsOf(currentSkillId(skillId), saved);
  const top = Math.max(...rows.map(levelOf));
  const giving = rows.filter((row) => levelOf(row) === top);
  return giving.length > 0 && giving.every((row) => typeof row === "object" && row.atRisk === true);
}
