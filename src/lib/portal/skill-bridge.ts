/*
 * The bridge from the question bank's older 39 catalog skills, split into 92 sub-skills
 * (src/lib/subskills/taxonomy.ts), to the skills of the one list (src/lib/skills/ids72.ts), by ID.
 *
 * A question's own tag (question_skills72, read through src/lib/bank/) always comes first. The bridge
 * serves what has no tag or no saved level: the level a student reached before levels were saved by
 * skill, the older catalog skill a set is drawn from, and a question that has no tag yet. Every skill
 * has at least one sub-skill here, a new one too, or it could serve no question until its tags are in.
 *
 * Pure data and arithmetic, safe on the client.
 */
import type { SkillLevel } from "@/components/portal/skill-levels";
import type { Level72 } from "@/lib/play/types";

const RW = (id: string) => `rw-skill-${id}`;
const MA = (id: string) => `ma-skill-${id}`;
const CID = (k: string) => RW(`central-ideas-and-details--${k}`);
const COE = (k: string) => RW(`command-of-evidence--${k}`);
const INF = (k: string) => RW(`inferences--${k}`);
const WIC = (k: string) => RW(`words-in-context--${k}`);
const TSP = (k: string) => RW(`text-structure-and-purpose--${k}`);
const CTC = (k: string) => RW(`cross-text-connections--${k}`);
const SYN = (k: string) => RW(`rhetorical-synthesis--${k}`);
const TRN = (k: string) => RW(`transitions--${k}`);
const LE1 = (k: string) => MA(`linear-equations-in-one-variable--${k}`);
const LE2 = (k: string) => MA(`linear-equations-in-two-variables--${k}`);
const LF = (k: string) => MA(`linear-functions--${k}`);
const SYS = (k: string) => MA(`systems-of-two-linear-equations-in-two-variables--${k}`);
const INQ = (k: string) => MA(`linear-inequalities-in-one-or-two-variables--${k}`);
const EQX = (k: string) => MA(`equivalent-expressions--${k}`);
const NLE = (k: string) =>
  MA(`nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables--${k}`);
const NLF = (k: string) => MA(`nonlinear-functions--${k}`);
const RAT = (k: string) => MA(`ratios-rates-proportional-relationships-and-units--${k}`);
const PCT = (k: string) => MA(`percentages--${k}`);
const ONE = (k: string) =>
  MA(`one-variable-data-distributions-and-measures-of-center-and-spread--${k}`);
const TWO = (k: string) => MA(`two-variable-data-models-and-scatterplots--${k}`);
const AV = (k: string) => MA(`area-and-volume--${k}`);
const LAT = (k: string) => MA(`lines-angles-and-triangles--${k}`);
const RTT = (k: string) => MA(`right-triangles-and-trigonometry--${k}`);
const CIR = (k: string) => MA(`circles--${k}`);

/** Each skill, by its ID, and the sub-skills whose answers stand for it. */
export const BRIDGE: Readonly<Record<string, readonly string[]>> = {
  // Information and Ideas
  "rw-main-idea": [CID("main")],
  "rw-key-details": [CID("detail"), CID("literary")],
  "rw-evidence-from-a-text": [COE("quote")],
  "rw-evidence-from-research": [COE("claim")],
  "rw-reading-tables": [COE("data")],
  "rw-reading-graphs": [COE("data")],
  "rw-completing-an-argument": [INF("complete")],
  "rw-inferring-from-findings": [INF("data")],
  // Craft and Structure
  "rw-precise-word-choice": [WIC("precise")],
  "rw-advanced-vocabulary": [WIC("meaning")],
  "rw-meaning-in-context": [WIC("meaning")],
  "rw-text-structure": [TSP("structure")],
  "rw-main-purpose": [TSP("purpose")],
  "rw-function-of-a-sentence": [TSP("underlined")],
  "rw-comparing-two-texts": [CTC("compare")],
  "rw-responding-across-texts": [CTC("respond")],
  // Expression of Ideas
  "rw-notes-similarities-and-differences": [SYN("compare")],
  "rw-notes-writing-for-a-goal": [
    SYN("audience"),
    SYN("example"),
    SYN("emphasize"),
    SYN("generalize"),
  ],
  "rw-notes-presenting-a-study": [SYN("explain"), SYN("detail")],
  "rw-transitions-adding-on": [TRN("addition"), TRN("example"), TRN("clarify")],
  "rw-transitions-contrast": [TRN("contrast")],
  "rw-transitions-cause-and-sequence": [TRN("cause"), TRN("sequence")],
  // Standard English Conventions
  "rw-sentence-boundaries": [RW("sentence-boundaries-and-joining-independent-clauses")],
  "rw-essential-and-extra-details": [
    RW("essential-versus-nonessential-information-including-names-and-titles"),
    RW("joining-main-and-dependent-clauses"),
  ],
  "rw-colons-and-dashes": [
    RW("colons-and-dashes-introducing-explanations-or-lists"),
    RW("lists-and-series"),
  ],
  "rw-unneeded-punctuation": [RW("unnecessary-punctuation-within-a-sentence")],
  "rw-subject-verb-agreement": [RW("subject-verb-agreement")],
  "rw-verb-forms": [RW("finite-versus-nonfinite-verb-forms")],
  "rw-verb-tense": [RW("verb-tense-and-aspect")],
  "rw-pronoun-agreement": [RW("pronoun-antecedent-agreement")],
  "rw-plurals-and-possessives": [RW("plurals-possessives-and-contractions")],
  "rw-modifier-placement": [RW("modifier-placement")],
  // Algebra
  "m-solving-linear-equations": [LE1("solve"), LE1("expression")],
  "m-number-of-solutions": [LE1("count")],
  "m-equations-from-words": [LE1("story"), LE2("write")],
  // here, as at quadratics and inferences, the order is the one older saved work was filed by
  "m-slope-and-rate-of-change": [LF("slope"), LE2("context")],
  "m-linear-functions": [LF("evaluate")],
  "m-graphs-of-lines": [LE2("graph"), LF("graph")],
  "m-parallel-and-perpendicular-lines": [LE2("parallel")],
  "m-solving-systems": [SYS("solve")],
  "m-systems-in-context": [SYS("story"), SYS("count")],
  "m-linear-inequalities": [INQ("graph"), INQ("story"), INQ("solve")],
  // Advanced Math
  "m-expanding-and-factoring": [EQX("factor")],
  "m-exponents-and-radicals": [EQX("poly"), EQX("rational")],
  "m-solving-quadratics": [NLE("quadratic"), NLE("count")],
  "m-radical-and-rational-equations": [NLE("radical"), NLE("rational")],
  "m-graphs-of-quadratics": [NLF("quadratic")],
  "m-nonlinear-systems": [NLE("system")],
  "m-exponential-functions": [NLF("exponential")],
  "m-polynomials": [NLF("zeros")],
  "m-functions-and-transformations": [NLF("rules")],
  // Problem-Solving and Data Analysis
  "m-ratios-and-proportions": [RAT("ratio")],
  "m-units-and-conversions": [RAT("rate"), RAT("convert")],
  "m-percentages": [PCT("change"), PCT("of")],
  "m-mean-median-and-spread": [ONE("center"), ONE("spread")],
  "m-reading-data-displays": [ONE("read")],
  "m-scatterplots": [TWO("fit"), TWO("models")],
  "m-probability": [MA("probability-and-conditional-probability")],
  "m-samples-and-margin-of-error": [
    MA("inference-from-sample-statistics-and-margin-of-error"),
    MA("evaluating-statistical-claims-observational-studies-and-experiments"),
  ],
  // Geometry and Trigonometry
  "m-area-and-perimeter": [AV("area"), AV("scale")],
  "m-volume-and-surface-area": [AV("volume")],
  "m-lines-and-angles": [LAT("parallel")],
  "m-triangles": [LAT("similar"), LAT("angles")],
  "m-right-triangles": [RTT("pythagoras")],
  "m-trigonometric-ratios": [RTT("trig")],
  "m-circles": [CIR("measure")],
  "m-circle-equations": [CIR("equation")],
  // New on 2026-12-25. Last on purpose: a question with no tag is filed under the first skill that reads its
  // sub-skill, and these are cut out of the skills above.
  "rw-notes-example": [SYN("example")],
  "rw-transition-placement": [RW("sentence-boundaries-and-joining-independent-clauses")],
  "m-meaning-linear": [LE2("context")],
  "m-writing-lines": [LE2("write"), LE2("graph")],
  "m-inequalities-from-words": [INQ("story")],
  "m-rearranging-formulas": [LE1("expression")],
  "m-absolute-value": [NLE("radical")],
  "m-how-many-quadratic": [NLE("count")],
  "m-exponential-values": [NLF("exponential")],
  "m-meaning-nonlinear": [NLF("exponential"), NLF("quadratic")],
  "m-function-graphs": [NLF("rules")],
  "m-scaling-shapes": [AV("scale")],
};

/** The portal's levels: Not started, Bronze, Silver, Gold, Platinum (src/lib/play/mastery.ts). */
export type PortalLevel = Level72;

/**
 * The stored five (Not started, New, Learning, Understanding, Conquered) said in the portal's. New is one answer, right
 * or wrong, and earns nothing yet: Bronze is 3 right in a row, which is Learning (founder, 2026-12-25). Conquered is
 * Gold; only a skill set makes Platinum. The rule that moves a skill up is unchanged (src/lib/levels/rules.ts).
 */
export const toPortalLevel = (level: SkillLevel): PortalLevel => ([0, 0, 1, 2, 3] as const)[level];

/** The way back: a portal level on the stored scale, which the question difficulties are set by (daily-ten/select.ts). */
export const olderLevel = (level: PortalLevel, tried = false): SkillLevel =>
  level === 0 ? (tried ? 1 : 0) : ([0, 2, 3, 4, 4] as const)[level];

type Subs = ReadonlyMap<string, SkillLevel> | Readonly<Record<string, SkillLevel>>;
const practicedOf = (subSkillIds: readonly string[], levels: Subs): SkillLevel[] =>
  subSkillIds
    .map((id) =>
      levels instanceof Map ? levels.get(id) : (levels as Record<string, SkillLevel>)[id]
    )
    .filter((l): l is SkillLevel => l !== undefined && l > 0);

/** Whether the student has answered anything in these sub-skills. */
export const triedFromSubs = (subSkillIds: readonly string[], levels: Subs): boolean =>
  practicedOf(subSkillIds, levels).length > 0;

/**
 * A skill's level from the levels of its sub-skills: the average of the ones the student has practiced, rounded down, so
 * practicing one corner of a skill does not make the whole of it Gold. Bronze as soon as any of them has its 3 right in
 * a row; 0 until then.
 */
export function levelFromSubs(subSkillIds: readonly string[], levels: Subs): PortalLevel {
  const practiced = practicedOf(subSkillIds, levels).map(toPortalLevel);
  if (!practiced.some((l) => l > 0)) return 0;
  const average = practiced.reduce<number>((a, b) => a + b, 0) / practiced.length;
  return Math.max(1, Math.floor(average)) as PortalLevel;
}

/** One skill's level from the levels of its sub-skills. */
export const bridgedLevel = (skillId: string, levels: Subs): PortalLevel =>
  levelFromSubs(BRIDGE[skillId] ?? [], levels);

/** How many skills read each sub-skill (a few are shared by two). */
const SHARERS = new Map<string, number>();
for (const subs of Object.values(BRIDGE))
  for (const id of subs) SHARERS.set(id, (SHARERS.get(id) ?? 0) + 1);

/**
 * How many live questions stand behind one skill: the sum over its sub-skills, a shared
 * sub-skill's questions split evenly between the skills that read it, so a side's total is the
 * bank's own.
 */
export function bridgedQuestions(skillId: string, countOf: (subSkillId: string) => number): number {
  return Math.round(
    (BRIDGE[skillId] ?? []).reduce((sum, id) => sum + countOf(id) / (SHARERS.get(id) ?? 1), 0)
  );
}

/** The ID of the first skill that reads a sub-skill: where a question tagged with it is filed. */
const FIRST_READER = new Map<string, string>();
for (const [skillId, subs] of Object.entries(BRIDGE))
  for (const id of subs) if (!FIRST_READER.has(id)) FIRST_READER.set(id, skillId);

/** The ID of the skill a question in this sub-skill belongs to, or null for one not in the bridge. */
export const skillOfSubSkill = (subSkillId: string): string | null =>
  FIRST_READER.get(subSkillId) ?? null;
