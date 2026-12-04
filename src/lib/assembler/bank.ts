/*
 * Server only. Reads the catalog pools for a set of skills and keeps only what passes the
 * shared eligibility check: `fetchCatalogQuestionPool`, then `admitCatalogPool`
 * (readCatalogQuestionScope plus the catalogQuestionPayloadHash seal). Nothing here writes to
 * the question bank or keeps a hard-coded list of questions.
 */
import { createHash } from "node:crypto";
import { CATALOG_SKILLS, type CatalogSkill } from "@/data/curriculum/skill-catalog";
import { admitCatalogPool } from "@/lib/catalog-practice/session";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import {
  fetchCatalogQuestionPoolWithEvidence,
  fetchCatalogQuestionPoolsByIds,
  poolsFromRows,
  withPracticeSources,
  type PoolWithEvidence,
} from "@/lib/supabase/queries/catalog-question-pool";
import { readPoolRows } from "@/lib/supabase/queries/catalog-pool-rows";
import { createAdminClient } from "@/lib/supabase/server";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import type { BankItem, Section } from "./forms";
import { oneOfEachVariantFamily, variantFamilyOf, type Answered } from "./variant-family";

/** Known bad rows that must stay unserved (brief: bcdb21e4 fails to render). */
const HELD_BACK_PREFIXES = ["bcdb21e4"];
/** Whole skills read at once (each its own few requests); the next starts as soon as one is done. */
const LOAD_AT_ONCE = 8;

/** `work` on every item, at most `limit` at a time, results in the items' order. */
async function eachLimited<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<R>
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const at = next++;
      out[at] = await work(items[at]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const normalise = (text: string | null | undefined) =>
  (text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/** A generated variant's family ("vf:<real question id>", variant-family.ts); else comparison_key
 *  when the row has one, else a hash of the normalised passage and question. */
export function questionFamily(question: QuizQuestionWithChoices): string {
  const variant = variantFamilyOf(question);
  if (variant) return variant;
  const key = (question as QuizQuestionWithChoices & { comparison_key?: string | null })
    .comparison_key;
  if (key) return key;
  const text = [question.passage, question.question_text].map(normalise).join("\n");
  return `text:${createHash("sha256").update(text).digest("hex")}`;
}

export type AdmittedBank = {
  items: BankItem[];
  snapshots: Map<string, CatalogDeliverySnapshot>;
};

/** At most one member of each variant family (variant-family.ts): a set built from the bank can never
 *  hold a variant beside its real question or another variant of it. Run again on banks merged from
 *  several loads. A bank with no variants comes back as it was. */
export function separateVariants<B extends AdmittedBank>(
  bank: B,
  answered?: Answered,
  seed?: string
): B {
  const items = oneOfEachVariantFamily(bank.items, { answered, seed });
  if (items.length === bank.items.length) return bank;
  const kept = new Set(items.map((item) => item.id));
  return {
    ...bank,
    items,
    snapshots: new Map([...bank.snapshots].filter(([id]) => kept.has(id))),
  };
}

/** How a load keeps variants apart. `answered` (or a promise of it, read alongside the load): the
 *  student's answered questions, so a family keeps one they have not met. `separate: false` only for a
 *  load that looks up questions the student already owns (their misses): that caller separates among
 *  its own picks instead, so a miss never vanishes. */
export type LoadOptions = {
  answered?: Answered | PromiseLike<Answered>;
  separate?: boolean;
  /** A seeded build (the diagnostic): the same variant is kept every time. */
  seed?: string;
  /** The student, for a sampled read (loadAdmittedSample, pool72): never-answered questions first. */
  student?: string;
};

const sectionOf = (skill: CatalogSkill): Section => (skill.subject === "math" ? "math" : "reading");

/** One catalog skill's read, checked: its admitted snapshots and its rows by id. */
type Loaded = {
  skill: CatalogSkill;
  admitted: CatalogDeliverySnapshot[];
  byId: Map<string, QuizQuestionWithChoices>;
};

function admitRead(skill: CatalogSkill, read: PoolWithEvidence): Loaded {
  const pool = read.questions.filter(
    (row) => !HELD_BACK_PREFIXES.some((prefix) => row.id.startsWith(prefix))
  );
  // the evidence came with the pool read: it is not read a second time (speed pass, 2026-12-03)
  const admitted = admitCatalogPool(skill.id, pool, read.evidence);
  return { skill, admitted, byId: new Map(pool.map((row) => [row.id, row])) };
}

/** The bank the checked reads make: variants only beside their real questions, one member of each
 *  variant family (unless `options.separate` is false). */
async function bankFrom(loaded: readonly Loaded[], options: LoadOptions): Promise<AdmittedBank> {
  const items: BankItem[] = [];
  const snapshots = new Map<string, CatalogDeliverySnapshot>();
  // a variant is served only beside a live, original practice question it came from: one read of
  // those real questions for the whole load (catalog-question-pool.ts withPracticeSources)
  const kept = new Set(
    (await withPracticeSources(loaded.flatMap(({ byId }) => [...byId.values()]))).map((r) => r.id)
  );
  for (const { skill, admitted, byId } of loaded) {
    for (const snapshot of admitted) {
      const row = byId.get(snapshot.binding.questionId);
      if (!row || !kept.has(row.id)) continue;
      snapshots.set(snapshot.binding.questionId, snapshot);
      items.push({
        id: snapshot.binding.questionId,
        skillId: skill.id,
        domainId: skill.domainId,
        section: sectionOf(skill),
        difficulty: snapshot.student.difficulty_level,
        family: questionFamily(row),
      });
    }
  }
  if (options.separate === false) return { items, snapshots };
  return separateVariants({ items, snapshots }, await options.answered, options.seed);
}

/** Admitted questions for each skill, at most `maxDifficulty`. One bad skill never breaks the rest. */
export async function loadAdmittedBank(
  skillIds: readonly string[],
  maxDifficulty: number,
  /** Core plans read only the Practice plan's fixed set (QuizAccess.practiceSet). */
  practiceSet = false,
  /** Only these questions of each skill (a sampled pool, src/lib/play/server/pool72.ts). */
  onlyIds?: ReadonlyMap<string, readonly string[]>,
  options: LoadOptions = {}
): Promise<AdmittedBank> {
  const skills = CATALOG_SKILLS.filter((skill) => skillIds.includes(skill.id));
  let loaded: Loaded[];
  if (onlyIds) {
    // a sampled pool: every skill's few questions in the same two rounds of reads
    const read = await fetchCatalogQuestionPoolsByIds(
      skills.map((skill) => skill.id),
      { minimumDifficulty: 1, maximumDifficulty: maxDifficulty },
      onlyIds,
      { practiceSet }
    );
    loaded = skills.map((skill) =>
      admitRead(skill, read.get(skill.id) ?? { questions: [], evidence: new Map() })
    );
  } else {
    // Whole skills, a few at a time, each retried once: a busy database must not empty a section.
    loaded = await eachLimited(skills, LOAD_AT_ONCE, async (skill) => {
      for (let attempt = 1; ; attempt++) {
        try {
          return admitRead(
            skill,
            await fetchCatalogQuestionPoolWithEvidence(
              { skillId: skill.id, minimumDifficulty: 1, maximumDifficulty: maxDifficulty },
              "practice",
              // checked once below, for every skill of the load together
              { practiceSet, deferSourceCheck: true }
            )
          );
        } catch (error) {
          if (attempt < 2) continue;
          console.error(`[assembler] skill ${skill.id} could not be loaded`, error);
          return { skill, admitted: [], byId: new Map<string, QuizQuestionWithChoices>() };
        }
      }
    });
  }
  return bankFrom(loaded, options);
}

/**
 * Up to `perGroup` admitted questions of each group, in ONE database round trip (public.catalog_pool_rows,
 * catalog-pool-rows.ts): a 72-skill's tagged questions (kind "tag72") or a catalog skill's (kind
 * "catalog"), from a window that starts at a random place and wraps round, never-answered by
 * `options.student` first and spread over the difficulty levels. The database applies the pool
 * reader's filters; every row is then checked here as every pool is (poolsFromRows, admitRead,
 * bankFrom). `groupOf` names each question's group. Null when the function cannot be used, so the
 * caller samples the old way.
 */
export async function loadAdmittedGroups(
  groups: readonly { id: string; kind: "tag72" | "catalog" }[],
  perGroup: number,
  maxDifficulty: number,
  practiceSet: boolean,
  options: LoadOptions = {}
): Promise<(AdmittedBank & { groupOf: Map<string, string> }) | null> {
  const rows = await readPoolRows({
    skills: CATALOG_SKILLS.map((skill) => skill.id),
    groups,
    minimumDifficulty: 1,
    maximumDifficulty: maxDifficulty,
    practiceSet,
    perGroup,
    from: crypto.randomUUID(),
    // every sampled caller needs each question's evidence: one key row (evidenceOf)
    singleKey: true,
    student: options.student,
  });
  if (!rows) return null;
  const { pools, groups: groupsOf } = poolsFromRows(rows);
  const loaded = CATALOG_SKILLS.filter((skill) => pools.has(skill.id)).map((skill) =>
    admitRead(skill, pools.get(skill.id)!)
  );
  const bank = await bankFrom(loaded, options);
  const groupOf = new Map<string, string>();
  for (const item of bank.items) {
    const group = groupsOf.get(item.id)?.[0];
    if (group) groupOf.set(item.id, group);
  }
  return { ...bank, groupOf };
}

/** Like loadAdmittedBank, for these questions only, each checked under the catalog skill its reviewed
 *  tag names (a sampled pool, src/lib/play/server/pool72.ts): its tag is read with its answer key, in
 *  the same read. */
export async function loadAdmittedByIds(
  questionIds: readonly string[],
  maxDifficulty: number,
  practiceSet: boolean,
  options: LoadOptions = {}
): Promise<AdmittedBank> {
  const all = CATALOG_SKILLS.map((skill) => skill.id);
  return loadAdmittedBank(
    all,
    maxDifficulty,
    practiceSet,
    new Map(all.map((id) => [id, questionIds])),
    options
  );
}

/** Up to `count` reviewed questions of one catalog skill, from a random place in question-id order,
 *  wrapping round: ids only, so no question text or evidence is read to choose them. */
async function sampleCatalogSkill(skill: CatalogSkill, count: number, from: string) {
  const filter = [
    `raw_model_response->approved_tags->>catalog_skill_id.eq.${skill.id}`,
    `raw_model_response->evidence->approved_tags->>catalog_skill_id.eq.${skill.id}`,
  ].join(",");
  const read = async (after: boolean, limit: number) => {
    const q = createAdminClient().from("answer_key_entries").select("question_id").or(filter);
    const { data, error } = await (after ? q.gte("question_id", from) : q.lt("question_id", from))
      .order("question_id", { ascending: true })
      .limit(limit);
    if (error) throw new Error("Reviewed skill questions could not be loaded");
    return ((data ?? []) as { question_id: string | null }[]).flatMap((r) =>
      r.question_id ? [r.question_id] : []
    );
  };
  const first = await read(true, count);
  return first.length < count ? [...first, ...(await read(false, count - first.length))] : first;
}

/** Like loadAdmittedBank, but only a sample of each skill (`perSkill`, drawn fresh each call): for
 *  a run that uses a few questions a skill, where reading every question of every skill took
 *  seconds (the Daily 10 read 20,000 to pick ten). */
export async function loadAdmittedSample(
  skillIds: readonly string[],
  maxDifficulty: number,
  practiceSet: boolean,
  perSkill: number,
  options: LoadOptions = {}
): Promise<AdmittedBank> {
  const skills = CATALOG_SKILLS.filter((skill) => skillIds.includes(skill.id));
  // one round trip that returns only admissible questions (sub-second starts, 2026-12-03): a sample
  // of `perSkill` raw rows kept a fraction of them, so a quarter of it is asked for, spread over the
  // levels and never-answered first; the old sample below when the function cannot be used
  const one = await loadAdmittedGroups(
    skills.map((skill) => ({ id: skill.id, kind: "catalog" as const })),
    Math.max(6, Math.ceil(perSkill / 4)),
    maxDifficulty,
    practiceSet,
    options
  );
  if (one) return { items: one.items, snapshots: one.snapshots };
  const from = crypto.randomUUID();
  const only = new Map<string, string[]>();
  // every skill's sample at once (they were read eight at a time)
  const ids = await Promise.all(
    skills.map((skill) => sampleCatalogSkill(skill, perSkill, from).catch(() => [] as string[]))
  );
  skills.forEach((skill, k) => only.set(skill.id, ids[k]));
  return loadAdmittedBank(
    skills.map((s) => s.id),
    maxDifficulty,
    practiceSet,
    only,
    options
  );
}

export function skillsInSection(section: Section): string[] {
  return CATALOG_SKILLS.filter((skill) => sectionOf(skill) === section).map((skill) => skill.id);
}

export function skillsInDomain(domainId: string): string[] {
  return CATALOG_SKILLS.filter((skill) => skill.domainId === domainId).map((skill) => skill.id);
}

export function catalogSkill(skillId: string): CatalogSkill | undefined {
  return CATALOG_SKILLS.find((skill) => skill.id === skillId);
}
