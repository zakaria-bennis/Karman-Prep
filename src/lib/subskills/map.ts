/*
 * Which sub-skill a question belongs to, from the stored map (src/data/curriculum/
 * sub-skill-map.json, built offline by scripts/subskills/build-map.ts from the bank, read only).
 * A question that isn't in the map yet (published after the map was built) goes to its catalog
 * skill's catch-all sub-skill, so it still counts and is still served.
 * Server only: the map is about 150 KB.
 */
import "server-only";
import map from "@/data/curriculum/sub-skill-map.json";
import { fallbackSubSkill, getSubSkill } from "./taxonomy";
import { sourceOf } from "@/lib/assembler/variant-family";

const PREFIX = map.prefix;
let byQuestion: Map<string, string> | null = null;
let counts: Map<string, number> | null = null;

function index() {
  if (byQuestion) return byQuestion;
  byQuestion = new Map();
  counts = new Map();
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    const ids = list ? list.split(" ") : [];
    counts.set(sub, ids.length);
    for (const p of ids) byQuestion.set(p, sub);
  }
  return byQuestion;
}

/** The sub-skill of a question in a catalog skill. Never throws. A generated variant is never in the
 *  map: pass its real question's id (variant-source.ts) so it counts where that question is filed. */
export function subSkillOfQuestion(questionId: string, skillId: string): string {
  const found = index().get(questionId.slice(0, PREFIX));
  if (found && getSubSkill(found)?.skillId === skillId) return found;
  return fallbackSubSkill(skillId);
}

/** The sub-skill a bank item is served under: a generated variant's is its real question's (it is
 *  never in the map), so a family is never split between sub-skills (variant-family.ts). */
export function subSkillOfItem(item: { id: string; family: string }, skillId: string): string {
  return subSkillOfQuestion(sourceOf(item), skillId);
}

/** Where an answer is credited, catalog skill and sub-skill. A generated variant (`sourceId`, its
 *  real question, differs from its id) counts exactly where its real question's answer would: the
 *  map's sub-skill and that sub-skill's catalog skill, which can differ from the variant's own (a
 *  variant is stored under the first catalog skill its Library skill bridges to). A real question, or a
 *  variant whose real question is not in the map yet, keeps `skillId`. No read: the map is in memory. */
export function creditOf(
  questionId: string,
  sourceId: string,
  skillId: string
): { skillId: string; subSkillId: string } {
  if (sourceId && sourceId !== questionId) {
    const found = index().get(sourceId.slice(0, PREFIX));
    const owner = found ? getSubSkill(found)?.skillId : undefined;
    if (found && owner) return { skillId: owner, subSkillId: found };
  }
  return { skillId, subSkillId: subSkillOfQuestion(sourceId || questionId, skillId) };
}

/** A question in the map is a real one: no generated variant is ever filed there. */
export function inSubSkillMap(questionId: string): boolean {
  return !!questionId && index().has(questionId.slice(0, PREFIX));
}

/** How many live questions each sub-skill had when the map was built. */
export function subSkillQuestionCount(subSkillId: string): number {
  index();
  return counts?.get(subSkillId) ?? 0;
}
