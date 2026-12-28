/*
 * Which answers a skill's level may be worked out from: its own (2026-12-28).
 *
 * The bridge (src/lib/portal/skill-bridge.ts) reads a skill's level from the older sub-skills, and some
 * sub-skills stand behind two or three skills: tables and graphs are one sub-skill, and the skills added
 * on 2026-12-25 read those of the skills they were cut out of. So a skill never opened once read Gold on
 * its neighbor's answers. Every question now carries its own skill (question_skills72), old answers'
 * questions too, so an answer counts for the skill of its question and no other.
 *
 * An answer whose question has no skill on file (a question taken out of the bank) cannot say whose it
 * is: it counts for each skill that reads its sub-skill, as before, so nobody loses a level to it.
 *
 * Pure: safe on the server and in the browser.
 */
import type { SkillLevel } from "@/components/portal/skill-levels";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { levelFromAnswers, type LevelAnswer } from "@/lib/student/levels";
import { SKILLS72, currentSkillId, isSkill72Id } from "./ids72";

export interface OwnedAnswer extends LevelAnswer {
  /** The older sub-skill its question is filed under. */
  subSkillId: string;
  /** Its question's own skill, as tagged. Absent: not on file. */
  skill72?: string | null;
}

/** One skill's sub-skill levels, from the answers that are its own. */
export type OwnLevels = (skillId: string) => ReadonlyMap<string, SkillLevel>;

/** The skills that read a sub-skill (a few are shared). */
const READERS = new Map<string, string[]>();
for (const s of SKILLS72)
  for (const sub of BRIDGE[s.id] ?? []) READERS.set(sub, [...(READERS.get(sub) ?? []), s.id]);

/** Whether a skill reads its level from this sub-skill. */
export const readsSubSkill = (skillId: string, subSkillId: string) =>
  !!READERS.get(subSkillId)?.includes(currentSkillId(skillId));

/** The skills an answer counts for: its question's own, or every reader of its sub-skill when none is on file. */
export function ownersOf(a: Pick<OwnedAnswer, "subSkillId" | "skill72">): readonly string[] {
  if (a.skill72 && isSkill72Id(a.skill72)) return [currentSkillId(a.skill72)];
  return READERS.get(a.subSkillId) ?? [];
}

const NONE: ReadonlyMap<string, SkillLevel> = new Map();

/**
 * Each skill's sub-skill levels from its own answers. `stored`: the levels the older quizzes saved by
 * sub-skill (student_skill_levels). One counts for a skill that has an answer of its own there, and for
 * every reader when no answer says who earned it.
 */
export function ownLevels(
  answers: readonly OwnedAnswer[],
  stored: ReadonlyMap<string, SkillLevel>,
  nowMs: number
): OwnLevels {
  const bySkill = new Map<string, Map<string, LevelAnswer[]>>();
  const answered = new Set<string>();
  for (const a of answers) {
    answered.add(a.subSkillId);
    for (const id of ownersOf(a)) {
      const subs = bySkill.get(id) ?? new Map<string, LevelAnswer[]>();
      bySkill.set(id, subs);
      const list = subs.get(a.subSkillId) ?? [];
      subs.set(a.subSkillId, list);
      list.push(a);
    }
  }
  const out = new Map<string, Map<string, SkillLevel>>();
  for (const { id } of SKILLS72) {
    const reads = BRIDGE[id] ?? [];
    const own = bySkill.get(id) ?? new Map<string, LevelAnswer[]>();
    const levels = new Map<string, SkillLevel>();
    const put = (sub: string, list: readonly LevelAnswer[]) =>
      levels.set(sub, levelFromAnswers(list, nowMs));
    for (const sub of reads) {
      const list = own.get(sub);
      if (list) put(sub, list);
      const kept = stored.get(sub);
      if (kept !== undefined && (list || !answered.has(sub)))
        levels.set(sub, Math.max(levels.get(sub) ?? 0, kept) as SkillLevel);
    }
    // answered only in questions the older list files under a sub-skill this skill does not read: they are
    // its own all the same
    if (!levels.size && own.size && reads.length) put(reads[0], [...own.values()].flat());
    if (levels.size) out.set(id, levels);
  }
  return (skillId) => out.get(currentSkillId(skillId)) ?? NONE;
}
