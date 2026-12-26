// A lesson made ready for the player. A skill's lesson is its grammar rules (grammar/index.ts), then the
// steps written for it (play/<id>.ts), then two questions like the test's (skills/<id>.ts), whose answers a
// second writer worked out blind.
import { skill72 } from "@/lib/skills/ids72";
import { RULES_OF, grammarLesson, grammarParts, lessonOfRule } from "./grammar";
import { lessonFor } from "./index";
import { PLAY_LOADERS } from "./registry";
import type { Part, Playable, TryStep } from "./steps";
import type { Lesson } from "./types";

/** The last part of a skill's lesson: the student alone with a question. */
export const ownPartId = (skillId: string) => `${skillId}-own`;

export const ownPart = (lesson: Pick<Lesson, "id" | "tries">): Part => ({
  id: ownPartId(lesson.id),
  title: "On your own",
  steps: lesson.tries.map(({ twin, ...q }): TryStep => ({ do: "try", q, twin })),
});

async function rulesOf(skillId: string): Promise<Part[]> {
  const ids = RULES_OF[skillId] ?? [];
  const from = [...new Set(ids.map(lessonOfRule))];
  const parts = new Map(
    (await Promise.all(from.map(grammarParts))).flat().map((p) => [p.id, p] as const)
  );
  return ids.flatMap((id) => parts.get(id) ?? []);
}

/** A skill's lesson or a grammar lesson, by id; null when there is none. */
export async function playableFor(id: string): Promise<Playable | null> {
  const grammar = grammarLesson(id);
  if (grammar) {
    const parts = await grammarParts(id);
    return parts.length ? { id, name: grammar.name, parts, quizSkill: grammar.quizSkill } : null;
  }
  const skill = skill72(id);
  if (!skill) return null;
  const [lesson, rules, written] = await Promise.all([
    lessonFor(skill.id),
    rulesOf(skill.id),
    PLAY_LOADERS[skill.id]?.().then((m) => m.default) ?? [],
  ]);
  const parts = [...rules, ...written, ...(lesson ? [ownPart(lesson)] : [])];
  return parts.length ? { id: skill.id, name: skill.name, parts, quizSkill: skill.id } : null;
}
