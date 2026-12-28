// Lessons for the skills (shared contract 5, overnight build 2026-11-22). What a skill's page and quiz
// need lives in its own file and loads on demand, so a page carries only its own; the lesson as it is
// played, step by step, comes from playable.ts:
//   lessonFor(skillId)        the picture, strategy, traps, tip and questions, with the skill's name
//   strategyQuizFor(skillId)  at most five questions, each { text, choices, right, why, subject }
// Skill IDs are the ones in src/lib/skills/ids72.ts. Both resolve to null or [] for a skill that has
// none yet, so callers can show "coming soon" instead of failing.
import { SKILLS72, currentSkillId, skill72, type Skill72 } from "@/lib/skills/ids72";
import { LESSON_LOADERS } from "./registry";
import type { Lesson, StrategyQuestion } from "./types";

export type * from "./types";
export type * from "./figures";

/** A lesson with its skill. */
export type SkillLessonData = Lesson & { skill: Skill72 };

/** The most questions a strategy quiz holds (the founder's rule, 2026-11-16). */
export const STRATEGY_QUIZ_MAX = 5;

/** True when this skill has a lesson. */
export function hasLesson(skillId: string): boolean {
  return currentSkillId(skillId) in LESSON_LOADERS;
}

/** What is written for the skill's lesson, or null when it has none yet. */
export async function lessonFor(skillId: string): Promise<SkillLessonData | null> {
  const skill = skill72(skillId);
  const load = skill && LESSON_LOADERS[skill.id];
  if (!skill || !load) return null;
  const lesson = (await load()).default;
  return { ...lesson, skill };
}

/** The strategy quiz at the end of the skill's lesson: at most five questions, easy to harder. */
export async function strategyQuizFor(skillId: string): Promise<StrategyQuestion[]> {
  const lesson = await lessonFor(skillId);
  return lesson ? lesson.quiz.slice(0, STRATEGY_QUIZ_MAX).map(forQuiz) : [];
}

/** Bold is a lesson's own mark (types.ts): the quiz engine does not know it and showed the stars
 *  themselves ("the **Skipped term** trap"). A quiz question is given the words without them. */
const unbold = (text: string) => text.replace(/\*\*(.+?)\*\*/g, "$1");
const forQuiz = (q: StrategyQuestion): StrategyQuestion => ({
  ...q,
  text: unbold(q.text),
  ...(q.passage !== undefined && { passage: unbold(q.passage) }),
  choices: q.choices.map(unbold),
  why: unbold(q.why),
});

/** The strategy's name, for a quiz's start screen ("Fraction of the circle"), or null. */
export async function strategyNameFor(skillId: string): Promise<string | null> {
  return (await lessonFor(skillId))?.strategy.name ?? null;
}

/** The ID of the skill with this name in the Library ("Circles and radians" to "m-circles"). */
export function skillIdForName(name: string): string | undefined {
  return SKILLS72.find((s) => s.name === name)?.id;
}
