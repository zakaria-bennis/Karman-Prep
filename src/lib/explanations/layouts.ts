// The eight ways an explanation is laid out, and which one a question gets (founder, 2026-12-22:
// "custom explanation layouts per different type of question"). Why each looks as it does:
// docs/superpowers/specs/2026-12-22-explanation-layouts.md. Pure and small: student screens load it.
import { currentSkillId } from "@/lib/skills/ids72";
import type { StudentQuizQuestion } from "@/types/quiz";

export const EXPLANATION_LAYOUTS = [
  /** Words in context: the sentence with the word in place, its clue lit. */
  "word",
  /** One passage read for an idea, a detail, evidence, a purpose: the words that settle it. */
  "reading",
  /** Two texts: what each says, and how they meet. */
  "texts",
  /** A table or graph that settles a claim: its numbers side by side. */
  "data",
  /** Standard English: the rule, and the sentence with the fix in place. */
  "grammar",
  /** Transitions: the two ideas and the link between them. */
  "transition",
  /** Notes for a goal: the goal, and the notes the answer uses. */
  "notes",
  /** Math: the lines of work down to the answer. */
  "math",
] as const;
export type ExplanationLayout = (typeof EXPLANATION_LAYOUTS)[number];

/** The layout of each Reading and Writing skill (src/lib/skills/ids72.ts); every m- skill is math. */
const OF_SKILL: Record<string, ExplanationLayout> = {
  "rw-main-idea": "reading",
  "rw-key-details": "reading",
  "rw-evidence-from-a-text": "reading",
  "rw-evidence-from-research": "reading",
  "rw-reading-tables": "data",
  "rw-reading-graphs": "data",
  "rw-completing-an-argument": "reading",
  "rw-inferring-from-findings": "reading",
  "rw-precise-word-choice": "word",
  "rw-advanced-vocabulary": "word",
  "rw-meaning-in-context": "word",
  "rw-text-structure": "reading",
  "rw-main-purpose": "reading",
  "rw-function-of-a-sentence": "reading",
  "rw-comparing-two-texts": "texts",
  "rw-responding-across-texts": "texts",
  "rw-notes-similarities-and-differences": "notes",
  "rw-notes-presenting-a-study": "notes",
  "rw-notes-writing-for-a-goal": "notes",
  "rw-notes-example": "notes",
  "rw-transitions-adding-on": "transition",
  "rw-transitions-contrast": "transition",
  "rw-transitions-cause-and-sequence": "transition",
  "rw-sentence-boundaries": "grammar",
  "rw-transition-placement": "grammar",
  "rw-essential-and-extra-details": "grammar",
  "rw-colons-and-dashes": "grammar",
  "rw-unneeded-punctuation": "grammar",
  "rw-subject-verb-agreement": "grammar",
  "rw-pronoun-agreement": "grammar",
  "rw-verb-forms": "grammar",
  "rw-verb-tense": "grammar",
  "rw-modifier-placement": "grammar",
  "rw-plurals-and-possessives": "grammar",
};

export function layoutOfSkill(skill: string | null | undefined): ExplanationLayout | null {
  if (!skill) return null;
  return OF_SKILL[currentSkillId(skill)] ?? (skill.startsWith("m-") ? "math" : null);
}

type Asked = Pick<
  StudentQuizQuestion,
  | "subject"
  | "question_text"
  | "passage_a"
  | "passage_b"
  | "figure_kind"
  | "figure_table_data"
  | "figure_chart_data"
  | "figure_spec"
>;

/** What the question itself asks for. The SAT asks each kind of Reading and Writing question in
 *  the same few words every time, so the words name the kind even where no skill is stored. */
export function layoutOfQuestion(q: Asked): ExplanationLayout {
  if (q.subject === "math") return "math";
  const ask = q.question_text;
  if (/most logical transition/i.test(ask)) return "transition";
  if (/conventions of Standard English/i.test(ask)) return "grammar";
  if (/most logical and precise word|(?:word|phrase)[^.?]{0,80}most nearly mean/i.test(ask))
    return "word";
  if (/student wants to|relevant information from the notes|taken the following notes/i.test(ask))
    return "notes";
  if ((q.passage_a && q.passage_b) || (/\bText 1\b/.test(ask) && /\bText 2\b/.test(ask)))
    return "texts";
  if (
    q.figure_table_data ||
    q.figure_chart_data ||
    q.figure_spec != null ||
    /\bdata (?:from|in) the (?:table|graph|chart)\b/i.test(ask)
  )
    return "data";
  return "reading";
}

/** The layout for a question: its stored skill's, else the one its own words name. A skill that
 *  disagrees with a math or reading question is not believed. */
export function layoutFor(q: Asked, skill?: string | null): ExplanationLayout {
  const bySkill = layoutOfSkill(skill);
  if (!bySkill || (bySkill === "math") !== (q.subject === "math")) return layoutOfQuestion(q);
  return bySkill;
}
