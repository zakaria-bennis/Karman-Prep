// The order a subject's skills are learned in (founder, 2026-12-28): each folder uses what the ones before it teach,
// slope before systems, factoring before quadratics, sentences before punctuation. A folder stays whole and keeps its
// own order inside (folders.ts). The study plan's own set still comes before it (next-set.ts). Pure.
import { STRONG_LEVEL } from "@/lib/play/mastery";
import { FOLDERS72 } from "./folders";
import { skill72, type Section72 } from "./ids72";

export const FOLDER_ORDER: Readonly<Record<Section72, readonly string[]>> = {
  Math: [
    "Linear equations",
    "Ratios and percentages",
    "Functions and models",
    "Lines and slope",
    "Systems of equations",
    "Inequalities",
    "Expressions",
    "Data",
    "Probability and samples",
    "Equations",
    "Quadratics",
    "Exponential functions",
    "Area and volume",
    "Functions",
    "Angles and triangles",
    "Circles",
  ],
  "Reading and Writing": [
    "Sentence boundaries",
    "Verbs",
    "Central ideas and details",
    "Words in context",
    "Punctuation",
    "Nouns, pronouns, and modifiers",
    "Transitions",
    "Text structure and purpose",
    "Textual evidence",
    "Quantitative evidence",
    "Rhetorical synthesis",
    "Inferences",
    "Cross-text connections",
  ],
};

/** A subject's skills, the first to learn first. */
export const inOrder = (section: Section72) =>
  FOLDER_ORDER[section]
    .flatMap((name) => FOLDERS72.find((f) => f.name === name)?.ids ?? [])
    .flatMap((id) => skill72(id) ?? []);

/** The skills after this one that are not yet Gold, and past the last one, the ones left behind at the start. */
export function after(
  section: Section72,
  skillId: string,
  levels: Readonly<Record<string, number>>,
  count: number
) {
  const all = inOrder(section);
  const at = all.findIndex((s) => s.id === skillId);
  return [...all.slice(at + 1), ...all.slice(0, Math.max(at, 0))]
    .filter((s) => (levels[s.name] ?? 0) < STRONG_LEVEL)
    .slice(0, count);
}
