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
  options: { practiceSet?: boolean; onlyIds?: readonly string[] } = {}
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
      .in("publish_status", ["publish_ready", "publish_ready_with_verified_repair"])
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
  return lane === "practice" ? withPracticeSources(db, sorted) : sorted;
}

/**
 * A generated variant reaches practice only when its real question is an original question of the
 * practice pool (founder's ruling pending: 138 source questions are held for the full-length exams,
 * 7 for tryouts). One read for the whole load, only when it holds a variant: the real questions'
 * origin and pool. A variant whose real question is held, generated, or missing is left out.
 */
async function withPracticeSources(
  db: ReturnType<typeof createAdminClient>,
  questions: QuizQuestionWithChoices[]
): Promise<QuizQuestionWithChoices[]> {
  const sourceOf = new Map<string, string>();
  for (const q of questions) {
    const family = variantFamilyOf(q);
    if (family) sourceOf.set(q.id, family.slice(VARIANT_PREFIX.length));
  }
  if (!sourceOf.size) return questions;
  const sources = [...new Set(sourceOf.values())];
  const allowed = new Set<string>();
  for (let offset = 0; offset < sources.length; offset += 200) {
    const { data, error } = await practiceOnly(
      servableOnly(
        db
          .from("quiz_questions")
          .select("id")
          .in("id", sources.slice(offset, offset + 200))
          .filter("origin", "eq", "original")
      )
    );
    if (error) throw new Error("The real questions behind generated variants could not be read");
    for (const row of (data ?? []) as { id: string }[]) allowed.add(row.id);
  }
  return questions.filter((q) => {
    const source = sourceOf.get(q.id);
    if (!source || allowed.has(source)) return true;
    skipQuestion(q.id, "its real question is not an original practice question");
    return false;
  });
}
