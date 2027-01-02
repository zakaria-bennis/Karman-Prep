// ============================================================
// Ingestion-flow selectors for /admin/questions/review.
// Carved out of the old quiz.ts catch-all (audit M1).
// ============================================================

import { createAdminClient } from "@/lib/supabase/server";
import { isPracticeQuestion, practiceOnly } from "@/lib/assembler/pools";
import { PUBLISHABLE } from "@/lib/play/in-bank";
import { pageAt } from "@/lib/admin/question-list";
import { readAll } from "@/lib/db/read-all";
import type { Database } from "@/types/supabase";
import type { QuizQuestionWithChoices, ImportFlagType } from "@/types/quiz";
import { isValidNodeId } from "@/lib/question-bank/taxonomy";
import type { QuestionPage } from "./question-pages";

/** Only what was imported: a generated question is decided on in Review, and one that was pulled out is on Reports. */
const imported = <T extends { filter(c: string, o: string, v: unknown): T }>(query: T): T =>
  query.filter("origin", "eq", "original");

type QuizQuestionUpdate = Database["public"]["Tables"]["quiz_questions"]["Update"];

export interface QuestionReviewFilter {
  flag_type?: ImportFlagType;
  domain?: string;
  source_pdf?: string;
}

/** Questions whose import_status = 'needs_review', filterable by flag_type / domain / source_pdf, one page at a
 *  time with the true count of all that match. Powers /admin/questions/review.
 *
 *  Archived rows are left out: without the `archived_at IS NULL` predicate the page showed 72 partial_emit rows
 *  of two archived files alongside the genuinely new audit findings (product owner, 2026-05-29). */
export async function selectQuestionsNeedingReview(
  filter: QuestionReviewFilter,
  wanted: number
): Promise<QuestionPage> {
  const total = await countNeedingReview(filter);
  const { page, pages, from, to } = pageAt(total, wanted);
  if (total === 0) return { rows: [], total, page, pages, from };
  let q = imported(createAdminClient().from("quiz_questions").select("*, answer_choices(*)"))
    .eq("import_status", "needs_review")
    .is("archived_at", null);
  if (filter.flag_type) q = q.eq("import_flag_type", filter.flag_type);
  if (filter.domain) q = q.eq("domain", filter.domain);
  if (filter.source_pdf) q = q.eq("source_pdf", filter.source_pdf);
  const { data, error } = await q
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to);
  if (error) throw error;
  return { rows: (data ?? []) as QuizQuestionWithChoices[], total, page, pages, from };
}

/** How many questions need review, by the same filter, without reading any. */
export async function countNeedingReview(filter: QuestionReviewFilter = {}): Promise<number> {
  let q = imported(
    createAdminClient().from("quiz_questions").select("id", { count: "exact", head: true })
  )
    .eq("import_status", "needs_review")
    .is("archived_at", null);
  if (filter.flag_type) q = q.eq("import_flag_type", filter.flag_type);
  if (filter.domain) q = q.eq("domain", filter.domain);
  if (filter.source_pdf) q = q.eq("source_pdf", filter.source_pdf);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

/** Distinct list of source_pdf values currently in needs_review.
 *  Powers the PDF dropdown in /admin/questions/review.
 *  Same archive filter as above — see selectQuestionsNeedingReview. */
export async function selectNeedsReviewSourcePdfs(): Promise<string[]> {
  const supabase = createAdminClient();
  const rows = await readAll<{ source_pdf: string | null }>((from, to) =>
    imported(supabase.from("quiz_questions").select("source_pdf"))
      .eq("import_status", "needs_review")
      .is("archived_at", null)
      .not("source_pdf", "is", null)
      .order("id")
      .range(from, to)
  );
  return [...new Set(rows.flatMap((r) => r.source_pdf ?? []))].sort();
}

/** Live practice questions with no node_id assigned. One held for an exam is not among them: a lesson would show it
 *  before its exam does. Admin uses these
 *  in the Review UI to pick a node before sending the question live
 *  in a specific Learn quiz pool. One page at a time, newest first. */
export async function selectBankQuestions(wanted: number): Promise<QuestionPage> {
  const total = await countBankQuestions();
  const { page, pages, from, to } = pageAt(total, wanted);
  if (total === 0) return { rows: [], total, page, pages, from };
  const { data, error } = await practiceOnly(
    imported(createAdminClient().from("quiz_questions").select("*, answer_choices(*)"))
  )
    .is("node_id", null)
    .eq("is_live", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to);
  if (error) throw error;
  return { rows: (data ?? []) as QuizQuestionWithChoices[], total, page, pages, from };
}

/** The newest of them, for "Accept": only what finding their lesson needs. */
export async function selectBankSlugs(
  most: number
): Promise<{ id: string; concept_slug: string | null }[]> {
  const { data, error } = await practiceOnly(
    imported(createAdminClient().from("quiz_questions").select("id, concept_slug"))
  )
    .is("node_id", null)
    .eq("is_live", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(most);
  if (error) throw error;
  return data ?? [];
}

/** How many questions wait in the bank without a node, without reading any. */
export async function countBankQuestions(): Promise<number> {
  const { count, error } = await practiceOnly(
    imported(
      createAdminClient().from("quiz_questions").select("id", { count: "exact", head: true })
    )
  )
    .is("node_id", null)
    .eq("is_live", true);
  if (error) throw error;
  return count ?? 0;
}

/** Accept a flagged question — flips it to live and clears flag fields.
 *  Optionally assigns a node_id at the same time.
 *
 *  When nodeId is a string, it MUST match a real curriculum node
 *  (CRIT-6). Otherwise the question gets written tied to a topic
 *  that doesn't exist — orphan, invisible to students AND admins.
 *  Passing `null` explicitly clears the node_id (separate intent
 *  from "skip the assignment"); we let null through. `undefined`
 *  means "don't touch node_id," same as before.
 *
 *  `reaches`: students can get it now. Accepting does not publish: practice and lessons also ask for a
 *  publish_status that the import sets, and most held questions do not have one. */
export async function acceptFlaggedQuestion(
  questionId: string,
  opts: { nodeId?: string | null } = {}
): Promise<{ reaches: boolean }> {
  if (typeof opts.nodeId === "string" && !isValidNodeId(opts.nodeId)) {
    throw new Error(
      `acceptFlaggedQuestion: nodeId "${opts.nodeId}" is not a curriculum node — ` +
        "refusing to write an orphan."
    );
  }
  const supabase = createAdminClient();
  const patch: QuizQuestionUpdate = {
    import_status: "ok",
    import_flag_type: null,
    import_flag_reason: null,
    updated_at: new Date().toISOString(),
  };
  if (opts.nodeId !== undefined) patch.node_id = opts.nodeId;
  const { data, error } = await supabase
    .from("quiz_questions")
    .update(patch)
    .eq("id", questionId)
    .select("*");
  if (error) throw error;
  const q = (data as { origin?: string; pool?: string; publish_status?: string }[])?.[0];
  return {
    reaches:
      q?.origin === "original" &&
      isPracticeQuestion(q) &&
      PUBLISHABLE.includes(q.publish_status ?? ""),
  };
}
