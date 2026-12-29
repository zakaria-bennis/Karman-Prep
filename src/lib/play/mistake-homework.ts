// A mistake set a tutor gives as homework (founder, 2026-12-29: "Mix, or one skill"): a row of tutor_homework whose
// target is one skill, or MIXED. Its questions are chosen when the student starts it (server/play-runs.ts startReview),
// from what they still have to fix then. Pure.
import { currentSkillId, isSkill72Id, skill72, type Skill72 } from "@/lib/skills/ids72";

export const MISTAKE_HOMEWORK = "mistake_set";
/** The target of a set across skills. */
export const MIXED = "mixed";
/** The most mistakes one set asks. A student with fewer gets what they have. */
export const HOMEWORK_MISTAKES = 20;

/** The skill a set is limited to; undefined for one across skills. */
export const mistakeSkill = (target: string | null): Skill72 | undefined =>
  target && isSkill72Id(target) ? skill72(currentSkillId(target)) : undefined;

export const mistakeTitle = (skill: { name: string } | undefined) =>
  skill ? `Mistake set: ${skill.name}` : "Mistake set";

/** Each homework has a run of its own, so two given at once never open or finish each other. */
const SCOPE = "review:hw:";
export const homeworkScope = (id: string) => `${SCOPE}${id}`;
export const homeworkOfScope = (scope: string | null): string | null =>
  scope?.startsWith(SCOPE) ? scope.slice(SCOPE.length) : null;

/** How many mistakes a student has still to fix: all of them, and by skill. */
export type MistakeCount = { all: number; skills: Readonly<Record<string, number>> };
export const countFor = (count: MistakeCount, target: string | null) => {
  const skill = mistakeSkill(target);
  return skill ? (count.skills[skill.id] ?? 0) : count.all;
};
