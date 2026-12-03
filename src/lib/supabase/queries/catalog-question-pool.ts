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

/** One bad row is left out with a log line; it never breaks the whole skill. */
function skipQuestion(questionId: string | null, reason: string) {
  console.error(`[catalog pool] skipped question ${questionId ?? "(no id)"}: ${reason}`);
}

/** What the practice lane asks of a question's publication (the real question behind a variant too). */
const PUBLISHABLE = ["publish_ready", "publish_ready_with_verified_repair"];

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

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
  options: {
    practiceSet?: boolean;
    onlyIds?: readonly string[];
    /** The caller checks the variants' real questions itself, once for a whole load
     *  (withPracticeSources; src/lib/assembler/bank.ts). */
    deferSourceCheck?: boolean;
  } = {}
): Promise<QuizQuestionWithChoices[]> {
  const scope = catalogPoolInputSchema.parse(input);
  const maximumDifficulty = servedMaxDifficulty(
    scope.maximumDifficulty,
    options.practiceSet === true
  );
  if (scope.minimumDifficulty > maximumDifficulty) return [];
  const skill = CATALOG_SKILLS.find((candidate) => candidate.id === scope.skillId)!;
  const db = createAdminClient();
  const evidence = new Map<string, unknown>();
  const seen = new Set<string>();
  const ambiguous = new Set<string>();
  // The ID is selected from the fixed catalog before entering PostgREST filter syntax.
  const filter = [
    `raw_model_response->approved_tags->>catalog_skill_id.eq.${skill.id}`,
    `raw_model_response->evidence->approved_tags->>catalog_skill_id.eq.${skill.id}`,
  ].join(",");
  const pageSize = 500;
  const only = options.onlyIds ? [...new Set(options.onlyIds)] : null;
  if (only && !only.length) return [];
  for (let offset = 0; ; offset += only ? 200 : pageSize) {
    const read = db
      .from("answer_key_entries")
      .select("id, question_id, raw_model_response")
      .or(filter);
    const { data, error } = await (only
      ? read.in("question_id", only.slice(offset, offset + 200))
      : read.order("id", { ascending: true }).range(offset, offset + pageSize - 1));
    if (error) throw new Error("Reviewed skill questions could not be loaded");
    for (const key of data ?? []) {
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
      if (tag.skill.id !== skill.id) {
        skipQuestion(key.question_id, "reviewed skill scope differs");
        continue;
      }
      if (tag.publicationAllowed) evidence.set(key.question_id, key.raw_model_response);
    }
    if (only ? offset + 200 >= only.length : (data ?? []).length < pageSize) break;
  }
  for (const id of ambiguous) {
    skipQuestion(id, "reviewed skill evidence is ambiguous");
    evidence.delete(id);
  }
  const ids = [...evidence.keys()];
  const questions: QuizQuestionWithChoices[] = [];
  for (let offset = 0; offset < ids.length; offset += 200) {
    const query = db
      .from("quiz_questions")
      .select("*, answer_choices(*)")
      .in("id", ids.slice(offset, offset + 200))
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
    const { data, error } = await (
      options.practiceSet ? practicePlanOnly(practice) : practice
    ).order("id", {
      ascending: true,
    });
    if (error) throw new Error("Reviewed skill questions could not be loaded");
    for (const row of data ?? []) {
      const raw = evidence.get(row.id);
      try {
        const tag = readCatalogQuestionScope(raw);
        if (
          tag.tags.question_payload_sha256 !==
          catalogQuestionPayloadHash(row as QuizQuestionWithChoices)
        ) {
          throw new Error("reviewed skill question snapshot differs from the approved delivery");
        }
        questions.push({
          ...row,
          reviewed_numeric_answers:
            row.answer_format === "numeric_entry"
              ? reviewedNumericAnswers(row, numericAnswerSetFromEvidence(raw))
              : undefined,
        } as QuizQuestionWithChoices);
      } catch (error) {
        skipQuestion(row.id, message(error));
      }
    }
  }
  const sorted = questions.sort((left, right) => left.id.localeCompare(right.id));
  // a caller that loads many skills checks the variants' real questions once for all of them
  return lane === "practice" && !options.deferSourceCheck ? withPracticeSources(sorted) : sorted;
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
    for (let offset = 0; offset < sources.length; offset += 200) {
      const { data, error } = await practiceOnly(
        servableOnly(
          db
            .from("quiz_questions")
            .select("id")
            .in("id", sources.slice(offset, offset + 200))
            .filter("origin", "eq", "original")
            .eq("is_live", true)
            .in("publish_status", PUBLISHABLE)
        )
      );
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
