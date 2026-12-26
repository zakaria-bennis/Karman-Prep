// What the plan knows about the skills themselves: which skill sits under which, and how many
// questions of a full SAT ask each one.
import { MODULE_BLUEPRINT } from "@/lib/sat-engine/module-blueprint";
import { SKILLS72, type Section72 } from "@/lib/skills/ids72";

/** The skills to be sure of before this one, the most important first. A student who is stuck goes back to
 *  one of these. A skill not listed stands on its own. (Claude's draft, 2026-12-22 and 25, for the founder to
 *  correct: he knows the teaching.) */
export const UNDER: Readonly<Record<string, readonly string[]>> = {
  // Reading
  "rw-main-idea": ["rw-key-details"],
  "rw-evidence-from-a-text": ["rw-main-idea"],
  "rw-evidence-from-research": ["rw-key-details"],
  "rw-reading-tables": ["rw-key-details"],
  "rw-reading-graphs": ["rw-reading-tables"],
  "rw-completing-an-argument": ["rw-main-idea"],
  "rw-inferring-from-findings": ["rw-key-details"],
  "rw-advanced-vocabulary": ["rw-precise-word-choice"],
  "rw-main-purpose": ["rw-main-idea"],
  "rw-text-structure": ["rw-main-purpose"],
  "rw-function-of-a-sentence": ["rw-main-purpose"],
  "rw-comparing-two-texts": ["rw-main-idea"],
  "rw-responding-across-texts": ["rw-comparing-two-texts"],
  // Writing
  "rw-notes-similarities-and-differences": ["rw-notes-writing-for-a-goal"],
  "rw-notes-presenting-a-study": ["rw-notes-writing-for-a-goal"],
  "rw-notes-example": ["rw-notes-writing-for-a-goal"],
  "rw-transition-placement": ["rw-sentence-boundaries"],
  "rw-essential-and-extra-details": ["rw-sentence-boundaries"],
  "rw-colons-and-dashes": ["rw-sentence-boundaries"],
  "rw-unneeded-punctuation": ["rw-essential-and-extra-details"],
  "rw-verb-forms": ["rw-sentence-boundaries"],
  "rw-verb-tense": ["rw-verb-forms"],
  "rw-modifier-placement": ["rw-sentence-boundaries"],
  // Algebra
  "m-number-of-solutions": ["m-solving-linear-equations"],
  "m-equations-from-words": ["m-solving-linear-equations"],
  "m-writing-lines": ["m-slope-and-rate-of-change"],
  "m-graphs-of-lines": ["m-slope-and-rate-of-change"],
  "m-parallel-and-perpendicular-lines": ["m-graphs-of-lines"],
  "m-linear-functions": ["m-solving-linear-equations"],
  "m-meaning-linear": ["m-slope-and-rate-of-change", "m-linear-functions"],
  "m-solving-systems": ["m-solving-linear-equations"],
  "m-systems-in-context": ["m-solving-systems", "m-equations-from-words"],
  "m-inequalities-from-words": ["m-equations-from-words"],
  "m-linear-inequalities": ["m-solving-linear-equations", "m-graphs-of-lines"],
  // Advanced Math
  "m-rearranging-formulas": ["m-solving-linear-equations"],
  "m-exponents-and-radicals": ["m-expanding-and-factoring"],
  "m-absolute-value": ["m-solving-linear-equations"],
  "m-solving-quadratics": ["m-expanding-and-factoring"],
  "m-how-many-quadratic": ["m-solving-quadratics"],
  "m-graphs-of-quadratics": ["m-solving-quadratics"],
  "m-exponential-functions": ["m-exponential-values", "m-percentages"],
  "m-exponential-values": ["m-exponents-and-radicals"],
  "m-meaning-nonlinear": ["m-meaning-linear", "m-exponential-values"],
  "m-radical-and-rational-equations": ["m-exponents-and-radicals"],
  "m-nonlinear-systems": ["m-solving-systems", "m-solving-quadratics"],
  "m-polynomials": ["m-expanding-and-factoring", "m-graphs-of-quadratics"],
  "m-functions-and-transformations": ["m-linear-functions"],
  "m-function-graphs": ["m-functions-and-transformations"],
  // Problem-Solving and Data Analysis
  "m-units-and-conversions": ["m-ratios-and-proportions"],
  "m-percentages": ["m-ratios-and-proportions"],
  "m-reading-data-displays": ["m-mean-median-and-spread"],
  "m-scatterplots": ["m-slope-and-rate-of-change"],
  "m-probability": ["m-ratios-and-proportions"],
  "m-samples-and-margin-of-error": ["m-mean-median-and-spread"],
  // Geometry and Trigonometry
  "m-volume-and-surface-area": ["m-area-and-perimeter"],
  "m-scaling-shapes": ["m-area-and-perimeter", "m-volume-and-surface-area"],
  "m-triangles": ["m-lines-and-angles"],
  "m-right-triangles": ["m-triangles"],
  "m-trigonometric-ratios": ["m-right-triangles"],
  "m-circles": ["m-area-and-perimeter", "m-lines-and-angles"],
  "m-circle-equations": ["m-expanding-and-factoring"],
};

const MATH_BLOCK: Record<string, string> = {
  Algebra: "algebra",
  "Advanced Math": "advanced_math",
  "Problem-Solving and Data Analysis": "data_analysis",
  "Geometry and Trigonometry": "geometry",
};

/** How many of a full exam's questions ask each skill: the first module and an average second one, from the
 *  real exams the module blueprint was measured on. Reading and Writing is measured skill by skill; Math
 *  only by domain, so a domain's skills share it evenly. */
export const ON_THE_SAT: Readonly<Record<string, number>> = (() => {
  const out: Record<string, number> = Object.fromEntries(SKILLS72.map((s) => [s.id, 0]));
  for (const section of ["reading", "math"] as const)
    for (const [kind, weight] of [
      ["module1", 1],
      ["harder", 0.5],
      ["easier", 0.5],
    ] as const)
      for (const block of MODULE_BLUEPRINT[section][kind].blocks) {
        const inDomain = SKILLS72.filter((s) => MATH_BLOCK[s.domain] === block.id);
        const types =
          block.types ?? inDomain.map((s) => ({ id: s.id, share: 1 / inDomain.length }));
        for (const t of types) out[t.id] = (out[t.id] ?? 0) + block.typical * weight * t.share;
      }
  return out;
})();

export const SECTIONS: readonly Section72[] = ["Reading and Writing", "Math"];
