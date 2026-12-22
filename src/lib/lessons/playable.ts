// A lesson made ready for the player. A skill's lesson is its grammar rules (grammar/index.ts), then the
// steps written for it (play/<id>.ts), then a question or two like the test's: the check-ins that were
// written, and worked out by a second writer, with the skill's lesson (skills/<id>.ts).
import { skill72 } from "@/lib/skills/ids72";
import { GRAMMAR, RULES_OF, grammarLesson, grammarParts, lessonOfRule } from "./grammar";
import { lessonFor } from "./index";
import { PLAY_LOADERS } from "./registry";
import type { Part, Playable, TryStep } from "./steps";
import type { Lesson } from "./types";

/** The last part of a skill's lesson: the student alone with a question. */
export const ownPartId = (skillId: string) => `${skillId}-own`;

/** At most this many questions at the end; each brings a second one after a miss. */
const OWN = 2;

export function ownPart(lesson: Pick<Lesson, "id" | "examples">): Part | null {
  const steps = lesson.examples
    .flatMap((e): TryStep[] => {
      if (!e.checkIn) return [];
      const { twin, ...q } = e.checkIn;
      return [{ do: "try", q, twin }];
    })
    .slice(-OWN);
  return steps.length ? { id: ownPartId(lesson.id), title: "On your own", steps } : null;
}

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
    lessonFor(id),
    rulesOf(id),
    PLAY_LOADERS[id]?.().then((m) => m.default) ?? [],
  ]);
  const own = lesson && ownPart(lesson);
  const parts = [...rules, ...written, ...(own ? [own] : [])];
  return parts.length ? { id, name: skill.name, parts, quizSkill: id } : null;
}

/** The grammar lessons in order, for the Library. */
export const grammarList = () => GRAMMAR;
