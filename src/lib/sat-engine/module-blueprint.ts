/*
 * The order and mix of question types in every exam module, measured from real SAT exams (founder,
 * 2026-12-05: "SAT exams have an order to them … you need to look at actual exams to see what the
 * order is, how many questions they usually have per question type, and then mimic that").
 *
 * How it was measured (2026-12-05, read only, from the bank's own source records): every original
 * question that keeps its source exam, module and question number. 163 real exams give Reading and
 * Writing positions; 274 Math modules give Math positions. The bank keeps only one copy of a question
 * shared by two exam versions, so most stored modules miss a few positions:
 *
 * - Reading and Writing runs in fixed blocks, in the order below, in 85 to 99% of question pairs
 *   (pairs of questions from different blocks in the same module; most block pairs 93% or more). Two pairs of types mix inside one
 *   block on real exams and are one block here: textual and quantitative evidence (quantitative first
 *   in 70% of pairs), and Boundaries with Form, Structure and Sense (41% / 59%).
 * - A block's size is counted only in modules where both of its edges are known (12 to 72 modules a
 *   block, each from a different exam). `min` and `max` start from the 10th and 90th percentile of
 *   those counts, with single outliers left out, and some are judgment calls where the low counts
 *   look like tagging gaps: Command of evidence has a minimum of 3 though its 10th percentile is 0
 *   (a module with no evidence question is not credible), and Central ideas in the harder Module 2
 *   has a minimum of 1 though 7 of its 16 modules counted 0. `typical` is the average over every
 *   stored module
 *   (position by position, 292 Module 1s, 69 harder and 71 easier Module 2s), rounded so the module
 *   adds up to its size.
 * - Inside a block the later question is harder in 66 to 75% of pairs (Karman's editorial rating,
 *   which is not taken from position), so questions run easier to harder inside each block.
 * - Math has no type blocks: the four domains are mixed and difficulty rises through the module.
 *   Algebra leans early (46% of the first third, 30% of the last) and Advanced Math and Geometry lean
 *   late. Domain counts are the position-by-position averages over every stored Math module (144
 *   Module 1s, 63 harder, 67 easier), checked against the College Board's specification (Algebra
 *   and Advanced Math about 35% each, Problem-Solving and Data Analysis and Geometry and
 *   Trigonometry about 15% each). Module 1 ranges also rest on the 43 Module 1s that miss at most
 *   three positions. The Module 2 ranges rest on very few near-complete modules: 4 harder (Advanced
 *   Math 7 or 8 in all four) and 2 easier, so they lean on the published shares. The harder Module 2
 *   is set to Advanced Math 7 to 9 (typical 8, below its position average of 8.85, matching the 4
 *   modules and the published 7.7) and Algebra 7 to 9 (typical 8) to keep 22.
 * - Typed-answer (student-produced) questions: 6.0 a module on average over the 144 Math Module 1s,
 *   4 to 7 in the 11 near-complete ones; they appear all through the module, more often near the end
 *   (about 20% of the first questions, 40% of the last).
 *
 * - Each skill's share of its block was measured again on 2026-12-25, after every original was sorted into
 *   today's skills: the 6,124 Reading and Writing originals that keep the module they came from. The same
 *   count on the skills of before gives the shares measured on 2026-12-05 to within 2 points, so only the
 *   sorting changed them. Block sizes and their order were not measured again.
 *
 * College Board cross-check (satsuite.collegeboard.org, "Question Distribution" tables, read
 * 2026-12-05): 27 Reading and Writing questions a module (25 scored, 2 trial) and 22 Math (20 and 2),
 * as here. Its Reading and Writing shares put about 7.6 Craft and Structure, 7.0 Information and
 * Ideas, 7.0 Standard English Conventions and 5.4 Expression of Ideas in a module; the real exams
 * measured here have 7.5, 7.1, 5.9 and 6.6 in Module 1 (6.1 and 6.3, 6.5 and 6.3 in the harder and
 * easier Module 2s): about one conventions question fewer and one transitions or synthesis question
 * more than the published share. The blueprint follows the measured exams. Math shares (about 7.7,
 * 7.7, 3.3, 3.3) agree within a question.
 *
 * Module sizes count the two unscored trial questions, as the measured real modules do. Working
 * tables: the exam-order notes beside the orchestrator's session (not in this public repository).
 */
import type { ModuleKind } from "./blueprint";
import type { EngineItem, Section } from "./params";
import { currentSkillId } from "@/lib/skills/ids72";

export type CountRange = { min: number; typical: number; max: number };

export type BlockSpec = CountRange & {
  id: string;
  /** Plain name, for reports. */
  label: string;
  /** The skills in this block, with their measured share of the block, listed in the order
   *  they lean on real exams (used only to break ties between questions of the same rating; the
   *  conventions types mix freely and are listed by share). A question tagged with one of these
   *  belongs here first. */
  types?: readonly { id: string; share: number }[];
  /** Catalog skills that place an untagged question here. */
  skills?: readonly string[];
  /** Domains that place a question here when nothing above does. */
  domains?: readonly string[];
};

export type ModuleSpec = {
  /** "blocks": block by block in the order listed, easier to harder inside each block.
   *  "difficulty": easiest to hardest across the module, blocks mixed (ties go in block order). */
  order: "blocks" | "difficulty";
  blocks: readonly BlockSpec[];
  /** Typed-answer questions a module (Math only). */
  typed?: CountRange;
};

const SEC_TYPES = [
  { id: "rw-sentence-boundaries", share: 0.187 },
  { id: "rw-verb-forms", share: 0.181 },
  { id: "rw-essential-and-extra-details", share: 0.157 },
  { id: "rw-subject-verb-agreement", share: 0.135 },
  { id: "rw-colons-and-dashes", share: 0.06 },
  { id: "rw-unneeded-punctuation", share: 0.056 },
  { id: "rw-verb-tense", share: 0.056 },
  { id: "rw-plurals-and-possessives", share: 0.053 },
  { id: "rw-modifier-placement", share: 0.042 },
  { id: "rw-pronoun-agreement", share: 0.037 },
  { id: "rw-transition-placement", share: 0.036 },
];

/** Reading and Writing blocks with each module kind's counts: [min, typical, max]. */
function rwBlocks(counts: Record<string, [number, number, number]>): BlockSpec[] {
  const block = (
    id: string,
    label: string,
    rest: Omit<BlockSpec, "id" | "label" | keyof CountRange>
  ): BlockSpec => {
    const [min, typical, max] = counts[id];
    return { id, label, min, typical, max, ...rest };
  };
  return [
    block("words_in_context", "Words in context", {
      types: [
        { id: "rw-meaning-in-context", share: 0.113 },
        { id: "rw-precise-word-choice", share: 0.455 },
        { id: "rw-advanced-vocabulary", share: 0.432 },
      ],
      skills: ["rw-skill-words-in-context"],
    }),
    block("text_structure_purpose", "Text structure and purpose", {
      types: [
        { id: "rw-main-purpose", share: 0.222 },
        { id: "rw-text-structure", share: 0.272 },
        { id: "rw-function-of-a-sentence", share: 0.506 },
      ],
      skills: ["rw-skill-text-structure-and-purpose"],
    }),
    block("cross_text", "Cross-text connections", {
      types: [
        { id: "rw-responding-across-texts", share: 0.514 },
        { id: "rw-comparing-two-texts", share: 0.486 },
      ],
      skills: ["rw-skill-cross-text-connections"],
    }),
    block("central_ideas", "Central ideas and details", {
      types: [
        { id: "rw-main-idea", share: 0.404 },
        { id: "rw-key-details", share: 0.596 },
      ],
      skills: ["rw-skill-central-ideas-and-details"],
    }),
    block("command_of_evidence", "Command of evidence", {
      types: [
        { id: "rw-reading-tables", share: 0.215 },
        { id: "rw-evidence-from-a-text", share: 0.199 },
        { id: "rw-reading-graphs", share: 0.232 },
        { id: "rw-evidence-from-research", share: 0.354 },
      ],
      skills: ["rw-skill-command-of-evidence"],
    }),
    block("inferences", "Inferences", {
      types: [
        { id: "rw-inferring-from-findings", share: 0.875 },
        { id: "rw-completing-an-argument", share: 0.125 },
      ],
      skills: ["rw-skill-inferences"],
    }),
    block("conventions", "Standard English conventions", {
      types: SEC_TYPES,
      domains: ["conventions"],
    }),
    block("transitions", "Transitions", {
      types: [
        { id: "rw-transitions-adding-on", share: 0.46 },
        { id: "rw-transitions-cause-and-sequence", share: 0.204 },
        { id: "rw-transitions-contrast", share: 0.336 },
      ],
      skills: ["rw-skill-transitions"],
    }),
    block("rhetorical_synthesis", "Rhetorical synthesis", {
      types: [
        { id: "rw-notes-similarities-and-differences", share: 0.334 },
        { id: "rw-notes-writing-for-a-goal", share: 0.278 },
        { id: "rw-notes-example", share: 0.149 },
        { id: "rw-notes-presenting-a-study", share: 0.239 },
      ],
      skills: ["rw-skill-rhetorical-synthesis"],
    }),
  ];
}

/** Math domain blocks, listed in their tie-break order (Algebra leans early, Geometry late). */
function mathBlocks(counts: Record<string, [number, number, number]>): BlockSpec[] {
  const labels: Record<string, string> = {
    algebra: "Algebra",
    data_analysis: "Problem-solving and data analysis",
    advanced_math: "Advanced math",
    geometry: "Geometry and trigonometry",
  };
  return Object.keys(labels).map((id) => {
    const [min, typical, max] = counts[id];
    return { id, label: labels[id], min, typical, max, domains: [id] };
  });
}

const TYPED: CountRange = { min: 5, typical: 6, max: 7 };

export const MODULE_BLUEPRINT: Record<Section, Record<ModuleKind, ModuleSpec>> = {
  reading: {
    module1: {
      order: "blocks",
      blocks: rwBlocks({
        words_in_context: [4, 4, 5],
        text_structure_purpose: [2, 3, 3],
        cross_text: [0, 0, 1],
        central_ideas: [1, 2, 3],
        command_of_evidence: [3, 3, 5],
        inferences: [1, 2, 2],
        conventions: [5, 6, 7],
        transitions: [1, 3, 4],
        rhetorical_synthesis: [2, 4, 5],
      }),
    },
    harder: {
      order: "blocks",
      blocks: rwBlocks({
        words_in_context: [3, 4, 5],
        text_structure_purpose: [1, 2, 3],
        cross_text: [0, 1, 1],
        central_ideas: [1, 1, 3],
        command_of_evidence: [3, 4, 5],
        inferences: [2, 3, 3],
        conventions: [5, 6, 7],
        transitions: [2, 3, 4],
        rhetorical_synthesis: [2, 3, 5],
      }),
    },
    easier: {
      order: "blocks",
      blocks: rwBlocks({
        words_in_context: [3, 4, 5],
        text_structure_purpose: [1, 2, 3],
        cross_text: [0, 1, 1],
        central_ideas: [1, 2, 3],
        command_of_evidence: [3, 3, 5],
        inferences: [1, 2, 3],
        conventions: [5, 7, 8],
        transitions: [2, 3, 5],
        rhetorical_synthesis: [2, 3, 4],
      }),
    },
  },
  math: {
    module1: {
      order: "difficulty",
      typed: TYPED,
      blocks: mathBlocks({
        algebra: [7, 8, 9],
        data_analysis: [2, 3, 4],
        advanced_math: [6, 7, 8],
        geometry: [3, 4, 5],
      }),
    },
    harder: {
      order: "difficulty",
      typed: TYPED,
      blocks: mathBlocks({
        algebra: [7, 8, 9],
        data_analysis: [2, 3, 4],
        advanced_math: [7, 8, 9],
        geometry: [2, 3, 4],
      }),
    },
    easier: {
      order: "difficulty",
      typed: TYPED,
      blocks: mathBlocks({
        algebra: [7, 8, 9],
        data_analysis: [2, 3, 4],
        advanced_math: [7, 8, 9],
        geometry: [2, 3, 4],
      }),
    },
  },
};

export function moduleSpec(section: Section, kind: ModuleKind): ModuleSpec {
  return MODULE_BLUEPRINT[section][kind];
}

/** The block a question belongs to: its skill tag first, then its catalog skill, then its domain. */
export function blockOf(spec: ModuleSpec, item: EngineItem): BlockSpec | null {
  const { blocks } = spec;
  return (
    (item.type
      ? blocks.find((b) => b.types?.some((t) => t.id === currentSkillId(item.type!)))
      : undefined) ??
    blocks.find((b) => b.skills?.includes(item.skillId)) ??
    blocks.find((b) => b.domains?.includes(item.domainId)) ??
    null
  );
}

/** A seeded stream of numbers in [0, 1) (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One module's count for each range, inside its min and max and adding up to `total`. Each count is
 * drawn near its typical value (the typical value half the time, one step away most of the rest),
 * then counts are moved one at a time, inside their ranges, until the total is right. The same
 * random stream gives the same counts.
 */
export function sampleCounts(
  ranges: readonly CountRange[],
  total: number,
  random: () => number
): number[] {
  const lowest = ranges.reduce((s, r) => s + r.min, 0);
  const highest = ranges.reduce((s, r) => s + r.max, 0);
  if (total < lowest || total > highest)
    throw new Error(`no counts inside the ranges add up to ${total} (${lowest} to ${highest})`);
  const counts = ranges.map((r) => {
    const options: { n: number; w: number }[] = [];
    for (let n = r.min; n <= r.max; n++) options.push({ n, w: 2 ** -Math.abs(n - r.typical) });
    let pick = random() * options.reduce((s, o) => s + o.w, 0);
    for (const o of options) if ((pick -= o.w) < 0) return o.n;
    return r.typical;
  });
  let sum = counts.reduce((s, x) => s + x, 0);
  while (sum !== total) {
    const up = sum < total;
    // Prefer moving a count back toward its typical value; then any count with room.
    const room = counts
      .map((n, i) => ({ i, n }))
      .filter(({ i, n }) => (up ? n < ranges[i].max : n > ranges[i].min));
    const toward = room.filter(({ i, n }) => (up ? n < ranges[i].typical : n > ranges[i].typical));
    const pool = toward.length ? toward : room;
    const { i } = pool[Math.floor(random() * pool.length)];
    counts[i] += up ? 1 : -1;
    sum += up ? 1 : -1;
  }
  return counts;
}
