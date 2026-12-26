// The folders a domain's skills are kept in on the skills page (founder, 2026-12-25): two to four skills that belong
// together, in the order they are best learned. Only that page groups them; everything else reads SKILLS72.
import { SKILLS72 } from "./ids72";

export interface Folder72 {
  domain: string;
  name: string;
  ids: readonly string[];
}

export const FOLDERS72: readonly Folder72[] = [
  {
    domain: "Information and Ideas",
    name: "Central ideas and details",
    ids: ["rw-main-idea", "rw-key-details"],
  },
  {
    domain: "Information and Ideas",
    name: "Textual evidence",
    ids: ["rw-evidence-from-a-text", "rw-evidence-from-research"],
  },
  {
    domain: "Information and Ideas",
    name: "Quantitative evidence",
    ids: ["rw-reading-tables", "rw-reading-graphs"],
  },
  {
    domain: "Information and Ideas",
    name: "Inferences",
    ids: ["rw-inferring-from-findings", "rw-completing-an-argument"],
  },
  {
    domain: "Craft and Structure",
    name: "Words in context",
    ids: ["rw-precise-word-choice", "rw-advanced-vocabulary", "rw-meaning-in-context"],
  },
  {
    domain: "Craft and Structure",
    name: "Text structure and purpose",
    ids: ["rw-text-structure", "rw-main-purpose", "rw-function-of-a-sentence"],
  },
  {
    domain: "Craft and Structure",
    name: "Cross-text connections",
    ids: ["rw-comparing-two-texts", "rw-responding-across-texts"],
  },
  {
    domain: "Expression of Ideas",
    name: "Rhetorical synthesis",
    ids: [
      "rw-notes-similarities-and-differences",
      "rw-notes-writing-for-a-goal",
      "rw-notes-presenting-a-study",
      "rw-notes-example",
    ],
  },
  {
    domain: "Expression of Ideas",
    name: "Transitions",
    ids: [
      "rw-transitions-adding-on",
      "rw-transitions-contrast",
      "rw-transitions-cause-and-sequence",
    ],
  },
  {
    domain: "Standard English Conventions",
    name: "Sentence boundaries",
    ids: ["rw-sentence-boundaries", "rw-transition-placement"],
  },
  {
    domain: "Standard English Conventions",
    name: "Punctuation",
    ids: ["rw-essential-and-extra-details", "rw-colons-and-dashes", "rw-unneeded-punctuation"],
  },
  {
    domain: "Standard English Conventions",
    name: "Verbs",
    ids: ["rw-subject-verb-agreement", "rw-verb-forms", "rw-verb-tense"],
  },
  {
    domain: "Standard English Conventions",
    name: "Nouns, pronouns, and modifiers",
    ids: ["rw-pronoun-agreement", "rw-plurals-and-possessives", "rw-modifier-placement"],
  },
  {
    domain: "Algebra",
    name: "Linear equations",
    ids: ["m-solving-linear-equations", "m-number-of-solutions", "m-equations-from-words"],
  },
  {
    domain: "Algebra",
    name: "Functions and models",
    ids: ["m-linear-functions", "m-meaning-linear"],
  },
  {
    domain: "Algebra",
    name: "Lines and slope",
    ids: [
      "m-slope-and-rate-of-change",
      "m-writing-lines",
      "m-graphs-of-lines",
      "m-parallel-and-perpendicular-lines",
    ],
  },
  {
    domain: "Algebra",
    name: "Systems of equations",
    ids: ["m-solving-systems", "m-systems-in-context"],
  },
  {
    domain: "Algebra",
    name: "Inequalities",
    ids: ["m-inequalities-from-words", "m-linear-inequalities"],
  },
  {
    domain: "Advanced Math",
    name: "Expressions",
    ids: [
      "m-expanding-and-factoring",
      "m-exponents-and-radicals",
      "m-rearranging-formulas",
      "m-polynomials",
    ],
  },
  {
    domain: "Advanced Math",
    name: "Equations",
    ids: ["m-absolute-value", "m-radical-and-rational-equations"],
  },
  {
    domain: "Advanced Math",
    name: "Quadratics",
    ids: [
      "m-solving-quadratics",
      "m-how-many-quadratic",
      "m-graphs-of-quadratics",
      "m-nonlinear-systems",
    ],
  },
  {
    domain: "Advanced Math",
    name: "Exponential functions",
    ids: ["m-exponential-functions", "m-exponential-values"],
  },
  {
    domain: "Advanced Math",
    name: "Functions",
    ids: ["m-functions-and-transformations", "m-meaning-nonlinear", "m-function-graphs"],
  },
  {
    domain: "Problem-Solving and Data Analysis",
    name: "Ratios and percentages",
    ids: ["m-ratios-and-proportions", "m-units-and-conversions", "m-percentages"],
  },
  {
    domain: "Problem-Solving and Data Analysis",
    name: "Data",
    ids: ["m-mean-median-and-spread", "m-reading-data-displays", "m-scatterplots"],
  },
  {
    domain: "Problem-Solving and Data Analysis",
    name: "Probability and samples",
    ids: ["m-probability", "m-samples-and-margin-of-error"],
  },
  {
    domain: "Geometry and Trigonometry",
    name: "Area and volume",
    ids: ["m-area-and-perimeter", "m-volume-and-surface-area", "m-scaling-shapes"],
  },
  {
    domain: "Geometry and Trigonometry",
    name: "Angles and triangles",
    ids: ["m-lines-and-angles", "m-triangles", "m-right-triangles", "m-trigonometric-ratios"],
  },
  {
    domain: "Geometry and Trigonometry",
    name: "Circles",
    ids: ["m-circles", "m-circle-equations"],
  },
];

const NAME = new Map(SKILLS72.map((s) => [s.id, s.name]));

/** A skill's name inside its folder: "Transitions: contrast" is "Contrast" under Transitions. */
export function nameInFolder(folder: string, skill: string): string {
  if (!skill.startsWith(`${folder}: `)) return skill;
  const rest = skill.slice(folder.length + 2);
  return rest[0].toUpperCase() + rest.slice(1);
}

/** A domain's skills in their folders. */
export function inFolders<T extends { name: string }>(
  domain: string,
  skills: readonly T[]
): { name: string; skills: T[] }[] {
  const by = new Map(skills.map((s) => [s.name, s]));
  return FOLDERS72.filter((f) => f.domain === domain).map((f) => ({
    name: f.name,
    skills: f.ids.flatMap((id) => by.get(NAME.get(id) ?? "") ?? []),
  }));
}
