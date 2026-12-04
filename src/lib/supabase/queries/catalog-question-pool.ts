import { createAdminClient } from "@/lib/supabase/server";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import {
  catalogPoolInputSchema,
  readCatalogQuestionScope,
  catalogQuestionPayloadHash,
} from "@/lib/question-bank/catalog-question-scope";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import {
  numericAnswerSetFromEvidence,
  reviewedNumericAnswers,
} from "@/lib/question-bank/numeric-answer-set";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { practiceOnly, practicePlanOnly } from "@/lib/assembler/pools";
import { servableOnly } from "@/lib/generator/gate";
import { servedMaxDifficulty } from "@/lib/plans/access";
import { VARIANT_PREFIX, variantFamilyOf } from "@/lib/assembler/variant-family";
import { readPoolRows, type PoolRow } from "./catalog-pool-rows";

/** One bad row is left out with a log line; it never breaks the whole skill. */
function skipQuestion(questionId: string | null, reason: string) {
  console.error(`[catalog pool] skipped question ${questionId ?? "(no id)"}: ${reason}`);
}

/** What the practice lane asks of a question's publication (the real question behind a variant too). */
const PUBLISHABLE = ["publish_ready", "publish_ready_with_verified_repair"];

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

type PoolOptions = {
  practiceSet?: boolean;
  onlyIds?: readonly string[];
  /** The caller checks the variants' real questions itself, once for a whole load
   *  (withPracticeSources; src/lib/assembler/bank.ts). */
  deferSourceCheck?: boolean;
};

/** A pool and each of its questions' reviewed evidence, as loadCatalogQuestionEvidence
 *  (src/lib/catalog-practice/supabase-store.ts) gives it: a question with more than one answer key
 *  row has none (it is ambiguous, and admission leaves it out). */
export type PoolWithEvidence = {
  questions: QuizQuestionWithChoices[];
  evidence: Map<string, unknown>;
};

/** Ids per read: an `in` list stays well inside a request line. */
const CHUNK = 200;
const chunks = <T>(list: readonly T[], size = CHUNK): T[][] => {
  const out: T[][] = [];
  for (let at = 0; at < list.length; at += size) out.push(list.slice(at, at + size));
  return out;
};

/**
 * Canonical catalog read lane; existing node/slug pools and histories are never rewritten. Practice
 * questions only, unless a server script (the exam form builder) passes `lane: "whole-bank"` as the
 * second argument; nothing a student sends can reach it.
 */
export async function fetchCatalogQuestionPool(
  input: unknown,
  lane: "practice" | "whole-bank" = "practice",
  /** Server only, from the student's plan: core plans (Free, Practice, school seats) read only the
   *  Practice plan's fixed set (quiz_questions.practice_plan; founder, 2026-11-13), and never above
   *  level 6 (`servedMaxDifficulty`: level 7 is Pro's, founder 2026-11-29). `onlyIds`
   *  limits the read to these questions (a pool that samples first, src/lib/play/server/pool72.ts):
   *  the same checks, on a few dozen rows instead of the whole skill. */
  options: PoolOptions = {}
): Promise<QuizQuestionWithChoices[]> {
  return (await readPool(input, lane, options, false)).questions;
}

/**
 * `fetchCatalogQuestionPool` with each question's reviewed evidence, for the admission check
 * (admitCatalogPool). The evidence is the answer key the pool read already holds; only whether a
 * question has a second answer key row is asked again, with ids alone, beside the question read.
 * It used to be read a second time whole (speed pass, 2026-12-03).
 */
export async function fetchCatalogQuestionPoolWithEvidence(
  input: unknown,
  lane: "practice" | "whole-bank" = "practice",
  options: PoolOptions = {}
): Promise<PoolWithEvidence> {
  return readPool(input, lane, options, true);
}

type KeyRow = { id?: string; question_id: string | null; raw_model_response: unknown };

/** The reviewed evidence of one skill's answer key rows, in the order read: a question's raw
 *  evidence when it is in the skill and allowed to publish; ambiguous and unreadable rows are
 *  left out with a log line. */
function skillEvidence(skillId: string, rows: readonly KeyRow[]): Map<string, unknown> {
  const evidence = new Map<string, unknown>();
  const seen = new Set<string>();
  const ambiguous = new Set<string>();
  for (const key of rows) {
    if (!key.question_id) {
      skipQuestion(null, "reviewed skill evidence has no question id");
      continue;
    }
    if (seen.has(key.question_id)) {
      ambiguous.add(key.question_id);
      continue;
    }
    seen.add(key.question_id);
    let tag: ReturnType<typeof readCatalogQuestionScope>;
    try {
      tag = readCatalogQuestionScope(key.raw_model_response);
    } catch (error) {
      skipQuestion(key.question_id, message(error));
      continue;
    }
    if (tag.skill.id !== skillId) {
      skipQuestion(key.question_id, "reviewed skill scope differs");
      continue;
    }
    if (tag.publicationAllowed) evidence.set(key.question_id, key.raw_model_response);
  }
  for (const id of ambiguous) {
    skipQuestion(id, "reviewed skill evidence is ambiguous");
    evidence.delete(id);
  }
  return evidence;
}

/** A delivered row whose seal matches its evidence, with its reviewed numeric answers; else null
 *  (logged). */
function sealedQuestion(
  row: Record<string, unknown>,
  raw: unknown
): QuizQuestionWithChoices | null {
  const question = row as unknown as QuizQuestionWithChoices;
  try {
    const tag = readCatalogQuestionScope(raw);
    if (tag.tags.question_payload_sha256 !== catalogQuestionPayloadHash(question)) {
      throw new Error("reviewed skill question snapshot differs from the approved delivery");
    }
    return {
      ...question,
      reviewed_numeric_answers:
        question.answer_format === "numeric_entry"
          ? reviewedNumericAnswers(question, numericAnswerSetFromEvidence(raw))
          : undefined,
    } as QuizQuestionWithChoices;
  } catch (error) {
    skipQuestion(question.id, message(error));
    return null;
  }
}

/** How many answer key rows each question has (any skill): ids only, every chunk at once. */
async function keyRowCounts(questionIds: readonly string[]): Promise<Map<string, number>> {
  const db = createAdminClient();
  const read = await Promise.all(
    chunks(questionIds).map((ids) =>
      db.from("answer_key_entries").select("question_id").in("question_id", ids)
    )
  );
  const counts = new Map<string, number>();
  for (const { data, error } of read) {
    if (error) throw new Error("Reviewed question evidence could not be loaded");
    for (const row of (data ?? []) as { question_id: string | null }[])
      if (row.question_id) counts.set(row.question_id, (counts.get(row.question_id) ?? 0) + 1);
  }
  return counts;
}

/** The evidence loadCatalogQuestionEvidence would give for these questions, from rows already
 *  read: none for a question with more than one answer key row. */
function evidenceOf(
  questions: readonly QuizQuestionWithChoices[],
  read: ReadonlyMap<string, unknown>,
  counts: ReadonlyMap<string, number>
): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const { id } of questions) {
    const count = counts.get(id) ?? 0;
    if (count === 1 && read.has(id)) out.set(id, read.get(id));
    else
      console.error(
        `[catalog practice] skipped question ${id}: reviewed question evidence is ${
          count > 1 ? "ambiguous" : "missing"
        }`
      );
  }
  return out;
}

/** The pools rows of public.catalog_pool_rows (catalog-pool-rows.ts) make, by catalog skill, each
 *  checked here exactly as the reads below check theirs: skillEvidence on its key rows, then
 *  sealedQuestion; `evidence` is what evidenceOf gives, `groups` each question's groups as asked. */
export function poolsFromRows(rows: readonly PoolRow[]): {
  pools: Map<string, PoolWithEvidence>;
  groups: Map<string, string[]>;
} {
  const pools = new Map<string, PoolWithEvidence>();
  const groups = new Map<string, string[]>();
  const bySkill = new Map<string, Map<string, PoolRow>>();
  for (const row of rows) {
    const id = row.question?.id as string | undefined;
    if (!id) continue;
    // a question asked for under two groups is one key row of its skill, not two
    const mine = bySkill.get(row.skill_id) ?? new Map<string, PoolRow>();
    mine.set(id, row);
    bySkill.set(row.skill_id, mine);
    const list = groups.get(id) ?? [];
    if (!list.includes(row.group_id)) list.push(row.group_id);
    groups.set(id, list);
  }
  for (const [skillId, mine] of bySkill) {
    const read = skillEvidence(
      skillId,
      [...mine.values()].map((row) => ({
        question_id: row.question.id as string,
        raw_model_response: row.evidence,
      }))
    );
    const questions: QuizQuestionWithChoices[] = [];
    for (const [id, row] of mine) {
      if (!read.has(id)) continue;
      const sealed = sealedQuestion(row.question, read.get(id));
      if (sealed) questions.push(sealed);
    }
    questions.sort((left, right) => left.id.localeCompare(right.id));
    const counts = new Map([...mine].map(([id, row]) => [id, row.key_rows]));
    pools.set(skillId, { questions, evidence: evidenceOf(questions, read, counts) });
  }
  return { pools, groups };
}

async function readPool(
  input: unknown,
  lane: "practice" | "whole-bank",
  options: PoolOptions,
  withEvidence: boolean
): Promise<PoolWithEvidence> {
  const scope = catalogPoolInputSchema.parse(input);
  const maximumDifficulty = servedMaxDifficulty(
    scope.maximumDifficulty,
    options.practiceSet === true
  );
  const none: PoolWithEvidence = { questions: [], evidence: new Map() };
  if (scope.minimumDifficulty > maximumDifficulty) return none;
  const skill = CATALOG_SKILLS.find((candidate) => candidate.id === scope.skillId)!;
  const db = createAdminClient();
  // The ID is selected from the fixed catalog before entering PostgREST filter syntax.
  const filter = [
    `raw_model_response->approved_tags->>catalog_skill_id.eq.${skill.id}`,
    `raw_model_response->evidence->approved_tags->>catalog_skill_id.eq.${skill.id}`,
  ].join(",");
  const pageSize = 500;
  const only = options.onlyIds ? [...new Set(options.onlyIds)] : null;
  if (only && !only.length) return none;
  // one round trip, with only the evidence the check reads (catalog-pool-rows.ts); the old reads
  // below when it cannot be used
  const oneRead =
    lane === "practice"
      ? await readPoolRows({
          skills: [skill.id],
          ...(only ? { onlyIds: only } : { groups: [{ id: skill.id, kind: "catalog" as const }] }),
          minimumDifficulty: scope.minimumDifficulty,
          maximumDifficulty,
          practiceSet: options.practiceSet === true,
        })
      : null;
  if (oneRead) {
    const read = poolsFromRows(oneRead).pools.get(skill.id) ?? none;
    const pool = options.deferSourceCheck
      ? read.questions
      : await withPracticeSources(read.questions);
    if (!withEvidence) return { questions: pool, evidence: new Map() };
    const kept = new Set(pool.map((q) => q.id));
    return {
      questions: pool,
      evidence: new Map([...read.evidence].filter(([id]) => kept.has(id))),
    };
  }
  const keys = () =>
    db.from("answer_key_entries").select("id, question_id, raw_model_response").or(filter);
  const rows: KeyRow[] = [];
  const take = ({ data, error }: { data: unknown; error: unknown }) => {
    if (error) throw new Error("Reviewed skill questions could not be loaded");
    rows.push(...((data ?? []) as KeyRow[]));
    return ((data ?? []) as KeyRow[]).length;
  };
  if (only) {
    // every chunk at once (they were read one after another)
    (await Promise.all(chunks(only).map((ids) => keys().in("question_id", ids)))).forEach(take);
  } else {
    // the first page alone (most reads end there), then four pages at a time
    const page = (n: number) =>
      keys()
        .order("id", { ascending: true })
        .range(n * pageSize, (n + 1) * pageSize - 1);
    let next = 0;
    let full = take(await page(next++)) === pageSize;
    while (full) {
      const read = await Promise.all([0, 1, 2, 3].map((k) => page(next + k)));
      next += 4;
      for (const result of read) {
        if (!full) break;
        full = take(result) === pageSize;
      }
    }
  }
  const evidence = skillEvidence(skill.id, rows);
  const ids = [...evidence.keys()];
  if (!ids.length) return none;
  const counted = withEvidence ? keyRowCounts(ids) : null;
  counted?.catch(() => undefined);
  const read = await Promise.all(
    chunks(ids).map((part) => {
      const query = db
        .from("quiz_questions")
        .select("*, answer_choices(*)")
        .in("id", part)
        .eq("is_live", true)
        .in("publish_status", PUBLISHABLE)
        .eq("subject", skill.subject)
        .eq("domain", skill.domainId)
        .in("topic_cluster", clusterLabelsForDomain(skill.domainId as SATDomain))
        .gte("difficulty_level", scope.minimumDifficulty)
        .lte("difficulty_level", maximumDifficulty);
      // Practice only: questions held for the full-length exams never reach a practice pool.
      // the gate: never an ungraded generated question (src/lib/generator/gate.ts)
      const shown = servableOnly(query);
      const practice = lane === "practice" ? practiceOnly(shown) : shown;
      return (options.practiceSet ? practicePlanOnly(practice) : practice).order("id", {
        ascending: true,
      });
    })
  );
  const questions: QuizQuestionWithChoices[] = [];
  for (const { data, error } of read) {
    if (error) throw new Error("Reviewed skill questions could not be loaded");
    for (const row of data ?? []) {
      const sealed = sealedQuestion(row as Record<string, unknown>, evidence.get(row.id));
      if (sealed) questions.push(sealed);
    }
  }
  const sorted = questions.sort((left, right) => left.id.localeCompare(right.id));
  // a caller that loads many skills checks the variants' real questions once for all of them
  const pool =
    lane === "practice" && !options.deferSourceCheck ? await withPracticeSources(sorted) : sorted;
  return {
    questions: pool,
    evidence: counted ? evidenceOf(pool, evidence, await counted) : new Map(),
  };
}

/**
 * Several skills' pools limited to given questions (`only`, per skill), each exactly what
 * `fetchCatalogQuestionPoolWithEvidence` gives with `onlyIds` and `deferSourceCheck`, in two rounds
 * of reads for all of them together instead of three rounds a skill (speed pass, 2026-12-03: a
 * section's endless run read some 30 skills, four at a time). The answer key rows are read whole for
 * the questions named, so a second row (another skill's) is seen in the same read; the skill's own
 * filters (subject, domain, cluster) are applied to the rows here, the others in the database. A
 * chunk that cannot be read is tried once more, then left out with a log line, so one busy read
 * never empties a whole section.
 */
export async function fetchCatalogQuestionPoolsByIds(
  skillIds: readonly string[],
  difficulty: { minimumDifficulty: number; maximumDifficulty: number },
  only: ReadonlyMap<string, readonly string[]>,
  options: { practiceSet?: boolean } = {}
): Promise<Map<string, PoolWithEvidence>> {
  const out = new Map<string, PoolWithEvidence>();
  const skills = skillIds.map((skillId) => {
    const scope = catalogPoolInputSchema.parse({ skillId, ...difficulty });
    return { scope, skill: CATALOG_SKILLS.find((c) => c.id === scope.skillId)! };
  });
  for (const { skill } of skills) out.set(skill.id, { questions: [], evidence: new Map() });
  const maximumDifficulty = servedMaxDifficulty(
    difficulty.maximumDifficulty,
    options.practiceSet === true
  );
  if (difficulty.minimumDifficulty > maximumDifficulty) return out;
  const wanted = new Map(skills.map(({ skill }) => [skill.id, new Set(only.get(skill.id) ?? [])]));
  const all = [...new Set([...wanted.values()].flatMap((ids) => [...ids]))];
  if (!all.length) return out;
  // one round trip (catalog-pool-rows.ts); the reads below when it cannot be used
  const rows = await readPoolRows({
    skills: skills.map(({ skill }) => skill.id),
    onlyIds: all,
    minimumDifficulty: difficulty.minimumDifficulty,
    maximumDifficulty,
    practiceSet: options.practiceSet === true,
  });
  if (rows) {
    const { pools } = poolsFromRows(rows);
    for (const { skill } of skills) {
      const mine = wanted.get(skill.id)!;
      const read = pools.get(skill.id);
      if (!read) continue;
      const questions = read.questions.filter((q) => mine.has(q.id));
      const kept = new Set(questions.map((q) => q.id));
      out.set(skill.id, {
        questions,
        evidence: new Map([...read.evidence].filter(([id]) => kept.has(id))),
      });
    }
    return out;
  }
  const db = createAdminClient();
  const tried = async <T>(work: () => PromiseLike<{ data: T | null; error: unknown }>) => {
    for (let attempt = 1; ; attempt++) {
      const result = await Promise.resolve(work()).then(
        (r) => r,
        (error: unknown) => ({ data: null, error })
      );
      if (!result.error) return (result.data ?? null) as T | null;
      if (attempt >= 2) {
        console.error("[catalog pool] a chunk of questions could not be read", result.error);
        return null;
      }
    }
  };
  // the questions are read beside their answer keys (they were read after them; speed pass,
  // 2026-12-03): a question whose evidence is not admitted is dropped below, as before
  const questionRead = Promise.all(
    chunks(all).map((ids) =>
      tried<Record<string, unknown>[]>(() => {
        const query = db
          .from("quiz_questions")
          .select("*, answer_choices(*)")
          .in("id", ids)
          .eq("is_live", true)
          .in("publish_status", PUBLISHABLE)
          .gte("difficulty_level", difficulty.minimumDifficulty)
          .lte("difficulty_level", maximumDifficulty);
        const practice = practiceOnly(servableOnly(query));
        return (options.practiceSet ? practicePlanOnly(practice) : practice).order("id", {
          ascending: true,
        });
      })
    )
  );
  type Tagged = KeyRow & { a: string | null; b: string | null };
  const keyRows = (
    await Promise.all(
      chunks(all).map((ids) =>
        tried<Tagged[]>(() =>
          db
            .from("answer_key_entries")
            .select(
              "id, question_id, raw_model_response, a:raw_model_response->approved_tags->>catalog_skill_id, b:raw_model_response->evidence->approved_tags->>catalog_skill_id"
            )
            .in("question_id", ids)
        )
      )
    )
  ).flatMap((rows) => rows ?? []);
  const counts = new Map<string, number>();
  for (const row of keyRows)
    if (row.question_id) counts.set(row.question_id, (counts.get(row.question_id) ?? 0) + 1);
  const evidence = new Map<string, Map<string, unknown>>();
  for (const { skill } of skills) {
    const mine = wanted.get(skill.id)!;
    evidence.set(
      skill.id,
      skillEvidence(
        skill.id,
        // the rows the skill's own filter would read: tagged with it, on either path
        keyRows.filter(
          (row) =>
            row.question_id !== null &&
            mine.has(row.question_id) &&
            (row.a === skill.id || row.b === skill.id)
        )
      )
    );
  }
  const questionRows = (await questionRead).flatMap((rows) => rows ?? []);
  for (const { skill } of skills) {
    const mine = evidence.get(skill.id)!;
    const clusters = clusterLabelsForDomain(skill.domainId as SATDomain);
    const questions: QuizQuestionWithChoices[] = [];
    for (const row of questionRows) {
      const id = row.id as string;
      if (
        !mine.has(id) ||
        row.subject !== skill.subject ||
        row.domain !== skill.domainId ||
        !clusters.includes(row.topic_cluster as string)
      )
        continue;
      const sealed = sealedQuestion(row, mine.get(id));
      if (sealed) questions.push(sealed);
    }
    questions.sort((left, right) => left.id.localeCompare(right.id));
    out.set(skill.id, { questions, evidence: evidenceOf(questions, mine, counts) });
  }
  return out;
}

/**
 * A generated variant reaches practice only when its real question is a live, original question of
 * the practice pool. A variant keeps its real question's wording, so a real question held for the
 * full-length exams or tryouts (founder's ruling pending: 138 and 7 on 2026-12-03), or pulled for a
 * fault, takes its variants with it (orchestrator's decision, 2026-12-03, noted for the founder).
 * One read for everything given, only when it holds a variant. When that read fails, the variants
 * are left out and the rest is served (logged once), so a skill never empties over it. A caller that
 * must tell a failed read from a question that is gone (the day's challenge check) passes
 * `{ onReadError: "throw" }`.
 */
export async function withPracticeSources<T extends { id: string }>(
  questions: T[],
  options: { onReadError?: "leave-out" | "throw" } = {}
): Promise<T[]> {
  const sourceOf = new Map<string, string>();
  for (const q of questions) {
    const family = variantFamilyOf(q);
    if (family) sourceOf.set(q.id, family.slice(VARIANT_PREFIX.length));
  }
  if (!sourceOf.size) return questions;
  const sources = [...new Set(sourceOf.values())];
  const allowed = new Set<string>();
  const db = createAdminClient();
  try {
    // every chunk at once
    const read = await Promise.all(
      chunks(sources).map((ids) =>
        practiceOnly(
          servableOnly(
            db
              .from("quiz_questions")
              .select("id")
              .in("id", ids)
              .filter("origin", "eq", "original")
              .eq("is_live", true)
              .in("publish_status", PUBLISHABLE)
          )
        )
      )
    );
    for (const { data, error } of read) {
      if (error) throw new Error(error.message);
      for (const row of (data ?? []) as { id: string }[]) allowed.add(row.id);
    }
  } catch (error) {
    if (options.onReadError === "throw") throw error;
    console.error(
      `[catalog pool] the real questions behind ${sourceOf.size} variants could not be read; the variants are left out: ${message(error)}`
    );
    return questions.filter((q) => !sourceOf.has(q.id));
  }
  return questions.filter((q) => {
    const source = sourceOf.get(q.id);
    if (!source || allowed.has(source)) return true;
    skipQuestion(q.id, "its real question is not a live original practice question");
    return false;
  });
}
