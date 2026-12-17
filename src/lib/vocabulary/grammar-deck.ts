// The grammar deck: the Standard English Conventions rules (src/data/vocabulary/grammar-rules.ts), and one
// "fix this sentence" card per worked example in those skills' lessons (src/lib/lessons/skills/): the
// example's passage with a wrong choice in the blank on the front, the fixed sentence and the rule on the back.
import { GRAMMAR_RULES } from "@/data/vocabulary/grammar-rules";
import type { Lesson } from "@/lib/lessons";
import { lessonFor } from "@/lib/lessons";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { GrammarCard } from "./flashcards";

/** The twelve Standard English Conventions skills. */
export const CONVENTIONS_SKILLS: readonly string[] = SKILLS72.filter(
  (s) => s.domain === "Standard English Conventions"
).map((s) => s.id);

export function ruleCards(): GrammarCard[] {
  return GRAMMAR_RULES.map((r) => ({
    id: `grammar:${r.id}`,
    deck: "grammar",
    front: r.name,
    rule: r.rule,
    example: r.example,
    skillId: r.skillId,
    kind: "rule",
  }));
}

/** Lesson text without its marks (bold, italic, underline). */
export function plain(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The fix cards from one lesson: each worked example with a passage, a blank, choices and a right one. */
export function fixCards(skillId: string, lesson: Pick<Lesson, "examples">): GrammarCard[] {
  const rule = GRAMMAR_RULES.find((r) => r.skillId === skillId);
  if (!rule) return [];
  const cards: GrammarCard[] = [];
  lesson.examples.forEach((ex, i) => {
    if (!ex.passage || !ex.choices || ex.right === undefined || !ex.passage.includes("______"))
      return;
    const wrong = ex.choices.findIndex((_, c) => c !== ex.right);
    if (wrong < 0) return;
    const fill = (choice: string) => plain(ex.passage!.replace("______", choice));
    cards.push({
      id: `grammar:${skillId}:fix-${i}`,
      deck: "grammar",
      front: fill(ex.choices[wrong]),
      rule: rule.rule,
      example: fill(ex.choices[ex.right]),
      skillId,
      kind: "fix",
    });
  });
  return cards;
}

/** The whole grammar deck: every rule card, then every fix card. Lessons load on demand. */
export async function loadGrammarDeck(): Promise<GrammarCard[]> {
  const lessons = await Promise.all(CONVENTIONS_SKILLS.map((id) => lessonFor(id)));
  const fixes = lessons.flatMap((lesson, i) =>
    lesson ? fixCards(CONVENTIONS_SKILLS[i], lesson) : []
  );
  return [...ruleCards(), ...fixes];
}
