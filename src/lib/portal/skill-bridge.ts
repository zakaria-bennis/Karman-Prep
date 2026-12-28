/*
 * The bridge from the question bank's skills to the portal's 72 (founder, 2026-11-15, in
 * src/app/dashboard/student/_portal/skills72.ts). The bank is still tagged with the 39 catalog skills, split into
 * 92 sub-skills (src/lib/subskills/taxonomy.ts), and every level a student earns is stored against
 * a sub-skill. Until the bank is retagged into the 72 (decided 2026-11-18, not done), each of the 72
 * reads the sub-skills that cover what it tests. The retag landed on 2026-11-22 (question_skills72,
 * read through src/lib/bank/): the Library's question counts and the Mistake Log's skills now come
 * from the real tags. This bridge still serves the levels (until the Quiz modes stream's
 * student_skill72_levels takes over) and the catalog skill a skill set is drawn from, and stands in
 * for any question that has no tag yet. Delete it when those two move.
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

/** Each of the 72, by its name in skills72.ts, and the sub-skills whose answers stand for it. */
export const BRIDGE: Readonly<Record<string, readonly string[]>> = {
  // Information and Ideas
  "Central ideas": [CID("main")],
  "Supporting details": [CID("detail"), CID("literary")],
  "Textual evidence: quotations": [COE("quote")],
  "Textual evidence: research": [COE("claim")],
  "Quantitative evidence: tables": [COE("data")],
  "Quantitative evidence: graphs": [COE("data")],
  "Inferences: completing an argument": [INF("complete")],
  "Inferences: research findings": [INF("data")],
  // Craft and Structure
  "Words in context: precise word": [WIC("precise")],
  "Words in context: advanced vocabulary": [WIC("meaning")],
  "Words in context: meaning of a word": [WIC("meaning")],
  "Text structure": [TSP("structure")],
  "Purpose of a text": [TSP("purpose")],
  "Function of a sentence": [TSP("underlined")],
  "Cross-text connections: comparing": [CTC("compare")],
  "Cross-text connections: responding": [CTC("respond")],
  // Expression of Ideas
  "Rhetorical synthesis: similarities and differences": [SYN("compare")],
  "Rhetorical synthesis: presenting a study": [SYN("explain"), SYN("detail")],
  "Rhetorical synthesis: meeting a goal": [
    SYN("audience"),
    SYN("example"),
    SYN("emphasize"),
    SYN("generalize"),
  ],
  "Transitions: addition": [TRN("addition"), TRN("example"), TRN("clarify")],
  "Transitions: contrast": [TRN("contrast")],
  "Transitions: cause and sequence": [TRN("cause"), TRN("sequence")],
  // Standard English Conventions: one catalog skill each
  "Boundaries: sentences": [RW("sentence-boundaries-and-joining-independent-clauses")],
  "Linking clauses": [RW("joining-main-and-dependent-clauses")],
  "Nonessential elements": [
    RW("essential-versus-nonessential-information-including-names-and-titles"),
  ],
  "Colons and dashes": [RW("colons-and-dashes-introducing-explanations-or-lists")],
  "Items in a series": [RW("lists-and-series")],
  "Unnecessary punctuation": [RW("unnecessary-punctuation-within-a-sentence")],
  "Subject-verb agreement": [RW("subject-verb-agreement")],
  "Pronoun-antecedent agreement": [RW("pronoun-antecedent-agreement")],
  "Verb forms": [RW("finite-versus-nonfinite-verb-forms")],
  "Verb tense": [RW("verb-tense-and-aspect")],
  "Subject-modifier placement": [RW("modifier-placement")],
  "Plurals and possessives": [RW("plurals-possessives-and-contractions")],
  // Algebra
  "Linear equations in one variable": [LE1("solve"), LE1("expression")],
  "Number of solutions to a linear equation": [LE1("count")],
  "Linear equation word problems": [LE1("story"), LE2("write")],
  "Slope and rate of change": [LF("slope"), LE2("context")],
  "Graphs of linear equations": [LE2("graph"), LF("graph")],
  "Parallel and perpendicular lines": [LE2("parallel")],
  "Linear functions": [LF("evaluate")],
  "Systems of linear equations": [SYS("solve")],
  "Systems of linear equations word problems": [SYS("story"), SYS("count")],
  "Linear inequalities": [INQ("graph"), INQ("story"), INQ("solve")],
  // Advanced Math
  "Factoring and expanding expressions": [EQX("factor")],
  "Operations with rational expressions": [EQX("rational")],
  "Radicals and rational exponents": [EQX("poly")],
  "Solving quadratic equations": [NLE("quadratic"), NLE("count")],
  "Quadratic graphs": [NLF("quadratic")],
  "Exponential functions": [NLF("exponential")],
  "Radical and rational equations": [NLE("radical"), NLE("rational")],
  "Linear and quadratic systems": [NLE("system")],
  "Polynomial functions and graphs": [NLF("zeros")],
  "Functions and transformations": [NLF("rules")],
  // Problem-Solving and Data Analysis
  "Ratios, rates, and proportions": [RAT("ratio")],
  "Unit conversion": [RAT("rate"), RAT("convert")],
  Percentages: [PCT("change"), PCT("of")],
  "Center and spread of data": [ONE("center"), ONE("spread")],
  "Data representations": [ONE("read")],
  Scatterplots: [TWO("fit"), TWO("models")],
  Probability: [MA("probability-and-conditional-probability")],
  "Samples and margin of error": [MA("inference-from-sample-statistics-and-margin-of-error")],
  "Evaluating statistical claims": [
    MA("evaluating-statistical-claims-observational-studies-and-experiments"),
  ],
  // Geometry and Trigonometry
  "Area and perimeter": [AV("area"), AV("scale")],
  "Volume and surface area": [AV("volume")],
  "Lines and angles": [LAT("parallel")],
  Triangles: [LAT("similar"), LAT("angles")],
  "Right triangles": [RTT("pythagoras")],
  "Right triangle trigonometry": [RTT("trig")],
  "Circle theorems": [CIR("measure")],
  "Circle equations": [CIR("equation")],
  Radians: [CIR("measure")],
};

/** The portal's levels: Not started, Bronze, Silver, Gold, Platinum (src/lib/play/mastery.ts). */
export type PortalLevel = Level72;

/**
 * The stored five (Not started, New, Learning, Understanding, Conquered) said in the portal's. New is one answer, right
 * or wrong, and earns nothing yet: Bronze is 3 right in a row, which is Learning (founder, 2026-12-25). Conquered is
 * Gold; only a skill set makes Platinum. The rule that moves a skill up is unchanged (src/lib/levels/rules.ts).
 */
export const toPortalLevel = (level: SkillLevel): PortalLevel => ([0, 0, 1, 2, 3] as const)[level];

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

/** One of the 72's level from the levels of its sub-skills. */
export const bridgedLevel = (name: string, levels: Subs): PortalLevel =>
  levelFromSubs(BRIDGE[name] ?? [], levels);

/** How many of the 72 read each sub-skill (a few are shared by two). */
const SHARERS = new Map<string, number>();
for (const subs of Object.values(BRIDGE))
  for (const id of subs) SHARERS.set(id, (SHARERS.get(id) ?? 0) + 1);

/**
 * How many live questions stand behind one of the 72: the sum over its sub-skills, a shared
 * sub-skill's questions split evenly between the skills that read it, so a side's total is the
 * bank's own.
 */
export function bridgedQuestions(name: string, countOf: (subSkillId: string) => number): number {
  return Math.round(
    (BRIDGE[name] ?? []).reduce((sum, id) => sum + countOf(id) / (SHARERS.get(id) ?? 1), 0)
  );
}

/** The first of the 72 that reads a sub-skill: where a question tagged with it is filed. */
const FIRST_READER = new Map<string, string>();
for (const [name, subs] of Object.entries(BRIDGE))
  for (const id of subs) if (!FIRST_READER.has(id)) FIRST_READER.set(id, name);

/** Which of the 72 a question in this sub-skill belongs to, or null for one not in the bridge. */
export const skillOfSubSkill = (subSkillId: string): string | null =>
  FIRST_READER.get(subSkillId) ?? null;

/** The catalog skill a skill set for one of the 72 is drawn from: its first sub-skill's. */
export function catalogSkillOf(name: string): string | null {
  const first = BRIDGE[name]?.[0];
  if (!first) return null;
  // a sub-skill id is its catalog skill's id, or that id and "--" and a key
  return first.split("--")[0];
}
