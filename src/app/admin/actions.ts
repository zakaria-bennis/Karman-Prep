"use server";

// ============================================================
// Server Actions — Admin curriculum UI
// Role-gated: admin only.
//
// Every action runs its input through a Zod schema before doing
// any DB writes. Server actions are typed at compile time, but a
// buggy client or future change that bypasses TS narrowing can
// post garbage at runtime — these guards keep it from reaching
// the question bank or curriculum content tables.
// ============================================================

import { safeAuth } from "@/lib/auth/dev-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logByClerk } from "@/lib/admin/portal/act-log";
import { ACCEPT_AT_ONCE } from "@/lib/admin/question-list";
import { requireRole } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";
import {
  insertQuestion,
  updateQuestion,
  updateQuestionDifficulty,
  updateQuestionDifficultyLevel,
  reorderQuestions,
  deleteQuestion,
  deleteQuestions,
  uploadQuestionImage,
  removeQuestionImage,
  acceptFlaggedQuestion,
  type NewQuestionInput,
} from "@/lib/supabase/queries/quiz";
import {
  upsertTextbook,
  upsertVideoURL,
  uploadVideoFile,
  deleteVideo,
} from "@/lib/supabase/queries/content";
import {
  softRejectQuestion,
  restoreRejectedQuestion,
  hardDeleteRejectedQuestion,
} from "@/lib/supabase/queries/quiz/rejected";
import { assertQuestionImageFile, LESSON_VIDEO_TYPES } from "@/lib/admin/question-image";
import { selectFieldHistory, selectChangedFieldsSet } from "@/lib/supabase/queries/quiz/history";
import type { QuizDifficulty, QuizQuestion } from "@/types/quiz";
import {
  acceptFlaggedQuestionInputSchema,
  bulkImportInputSchema,
  bulkRejectQuestionsInputSchema,
  deleteQuestionInputSchema,
  deleteVideoInputSchema,
  newQuestionInputSchema,
  rejectFlaggedQuestionInputSchema,
  removeQuestionImageInputSchema,
  reorderQuestionsInputSchema,
  saveTextbookInputSchema,
  saveVideoURLInputSchema,
  updateQuestionDifficultyInputSchema,
  updateQuestionDifficultyLevelInputSchema,
  updateQuestionInputSchema,
  uploadQuestionImageArgsSchema,
  uploadVideoArgsSchema,
} from "./schemas";

async function guardAdmin(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId) throw new Error("Not authenticated");
  const ok = await requireRole(userId, ["admin"]);
  if (!ok) throw new Error("Admin role required");
  return userId;
}

export async function actionAddQuestion(input: NewQuestionInput) {
  const v = newQuestionInputSchema.parse(input);
  await guardAdmin();
  const { question } = await insertQuestion(v as NewQuestionInput);
  if (v.node_id) revalidatePath(`/admin/curriculum/${v.node_id}`);
  return question;
}

export async function actionUpdateQuestionDifficulty(
  questionId: string,
  difficulty: QuizDifficulty,
  nodeId: string
) {
  updateQuestionDifficultyInputSchema.parse({ questionId, difficulty, nodeId });
  await guardAdmin();
  await updateQuestionDifficulty(questionId, difficulty);
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

export async function actionUpdateQuestionDifficultyLevel(
  questionId: string,
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7
) {
  updateQuestionDifficultyLevelInputSchema.parse({ questionId, level });
  await guardAdmin();
  await updateQuestionDifficultyLevel(questionId, level);
}

export async function actionUpdateQuestion(
  questionId: string,
  patch: Partial<
    Pick<
      QuizQuestion,
      | "question_text"
      | "difficulty"
      | "correct_answer"
      | "explanation_text"
      | "explanation_per_choice"
      | "hint"
      | "topic_cluster"
      | "desmos_strategy"
    >
  >,
  nodeId: string
) {
  updateQuestionInputSchema.parse({ questionId, patch, nodeId });
  await guardAdmin();
  await updateQuestion(questionId, patch);
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

// ── Content (textbook + video) actions ────────────────────

export async function actionSaveTextbook(nodeId: string, textbook: string) {
  saveTextbookInputSchema.parse({ nodeId, textbook });
  const userId = await guardAdmin();
  await upsertTextbook(nodeId, textbook, userId);
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

export async function actionSaveVideoURL(
  nodeId: string,
  videoUrl: string | null,
  durationSeconds: number | null
) {
  saveVideoURLInputSchema.parse({ nodeId, videoUrl, durationSeconds });
  const userId = await guardAdmin();
  await upsertVideoURL(nodeId, videoUrl, durationSeconds, userId);
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

export async function actionUploadVideo(
  nodeId: string,
  formData: FormData
): Promise<{ publicUrl: string }> {
  uploadVideoArgsSchema.parse({ nodeId });
  const userId = await guardAdmin();
  const file = formData.get("video") as File | null;
  if (!file) throw new Error("No video file in form data");
  const type = file.type || "video/mp4";
  if (!LESSON_VIDEO_TYPES.has(type)) throw new Error("Use an MP4, WebM or MOV video");

  const bytes = await file.arrayBuffer();
  const { publicUrl } = await uploadVideoFile(nodeId, file.name, bytes, type, userId);
  revalidatePath(`/admin/curriculum/${nodeId}`);
  return { publicUrl };
}

export async function actionDeleteVideo(nodeId: string, storagePath: string | null) {
  deleteVideoInputSchema.parse({ nodeId, storagePath });
  const userId = await guardAdmin();
  await deleteVideo(nodeId, storagePath, userId);
  await logByClerk(userId, "lesson video deleted", `lesson:${nodeId}`, "Deleted a lesson's video");
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

export async function actionReorderQuestions(orderedIds: string[], nodeId: string) {
  reorderQuestionsInputSchema.parse({ orderedIds, nodeId });
  await guardAdmin();
  await reorderQuestions(orderedIds);
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

export async function actionDeleteQuestion(questionId: string, nodeId: string) {
  deleteQuestionInputSchema.parse({ questionId, nodeId });
  const admin = await guardAdmin();
  await deleteQuestion(questionId);
  await logByClerk(
    admin,
    "question deleted",
    `question:${questionId}`,
    "Deleted a question for good"
  );
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

export async function actionUploadQuestionImage(
  questionId: string,
  nodeId: string,
  formData: FormData,
  alt: string | null
): Promise<{ publicUrl: string }> {
  uploadQuestionImageArgsSchema.parse({ questionId, nodeId, alt });
  await guardAdmin();
  const file = formData.get("image") as File | null;
  if (!file) throw new Error("No image file in form data");
  await assertQuestionImageFile(file);
  const bytes = await file.arrayBuffer();
  const { publicUrl } = await uploadQuestionImage(questionId, file.name, bytes, file.type, alt);
  revalidatePath(`/admin/curriculum/${nodeId}`);
  return { publicUrl };
}

export async function actionRemoveQuestionImage(
  questionId: string,
  nodeId: string,
  storagePath: string | null
) {
  removeQuestionImageInputSchema.parse({ questionId, nodeId, storagePath });
  await guardAdmin();
  await removeQuestionImage(questionId, storagePath);
  revalidatePath(`/admin/curriculum/${nodeId}`);
}

// Bulk-import row + result types now live in lib/question-bank/bulk-import.ts
// alongside the core import logic, so non-Clerk callers (e.g. the
// CRON_SECRET-authed CSV-inbox route) can use them without importing
// a server-action module.
export type { BulkImportRow, BulkImportResult } from "@/lib/question-bank/bulk-import";
import { bulkImportRows } from "@/lib/question-bank/bulk-import";
import type { BulkImportRow, BulkImportResult } from "@/lib/question-bank/bulk-import";

/** "1 question", "12 questions". */
const questions = (n: number) => `${n} ${n === 1 ? "question" : "questions"}`;

/** Bulk-import questions from a parsed CSV/JSON array.
 *
 *  - When `nodeId` is a string, every imported row is tied to that
 *    curriculum node (existing per-node panel flow).
 *  - When `nodeId` is null, rows land in the bank with node_id = NULL
 *    (new PDF-routine flow). Subject is derived from the row's
 *    `domain` field; rows without a domain are errored.
 *  - On duplicate (source_pdf + content_hash already present):
 *    silently skip, count toward `skipped_duplicates`.
 *  - On `import_status = 'needs_review'`: count toward
 *    `flagged_for_review` and require a non-empty flag_reason. */
export async function actionBulkImport(
  nodeId: string | null,
  subject: "reading" | "math" | null,
  rows: BulkImportRow[]
): Promise<BulkImportResult> {
  bulkImportInputSchema.parse({ nodeId, subject, rows });
  const admin = await guardAdmin();
  const result = await bulkImportRows(nodeId, subject, rows);
  if (result.inserted)
    await logByClerk(
      admin,
      "questions imported",
      nodeId ? `lesson:${nodeId}` : "question:many",
      `Imported ${questions(result.inserted)}`
    );
  if (nodeId) revalidatePath(`/admin/curriculum/${nodeId}`);
  revalidatePath("/admin/questions/review");
  return result;
}

// ── Question Review (acceptance / rejection of flagged rows) ─

export async function actionAcceptFlaggedQuestion(
  questionId: string,
  opts: { nodeId?: string | null } = {}
): Promise<void> {
  acceptFlaggedQuestionInputSchema.parse({ questionId, opts });
  await guardAdmin();
  await acceptFlaggedQuestion(questionId, opts);
  revalidatePath("/admin/questions/review");
  if (opts.nodeId) revalidatePath(`/admin/curriculum/${opts.nodeId}`);
}

export async function actionRejectFlaggedQuestion(questionId: string): Promise<void> {
  rejectFlaggedQuestionInputSchema.parse({ questionId });
  const admin = await guardAdmin();
  await deleteQuestion(questionId);
  await logByClerk(
    admin,
    "question deleted",
    `question:${questionId}`,
    "Deleted a question for good"
  );
  revalidatePath("/admin/questions/review");
}

/** Reject (DELETE) every question in `questionIds` in one round trip.
 *  Used by /admin/questions/review's "Reject N selected" control.
 *  A bad PDF can spray dozens of flagged rows; click-by-click reject
 *  is what audit issue #15 calls out. */
export async function actionBulkRejectQuestions(questionIds: string[]): Promise<{
  rejected: number;
  requested: number;
}> {
  bulkRejectQuestionsInputSchema.parse({ questionIds });
  const admin = await guardAdmin();
  const rejected = await deleteQuestions(questionIds);
  if (rejected)
    await logByClerk(
      admin,
      "question deleted",
      "question:many",
      `Deleted ${questions(rejected)} for good`
    );
  revalidatePath("/admin/questions/review");
  return { rejected, requested: questionIds.length };
}

/** Bulk-accept every question in the BANK tab — flips each to live
 *  and assigns the curriculum node implied by its concept_slug. Skips
 *  rows whose slug doesn't map to a node (rare; logs the count).
 *  Does NOT touch flagged (needs_review) questions — those still need
 *  human review by definition.
 *
 *  Returns counts so the UI can show "accepted N, skipped M".
 */
export async function actionAcceptAllBank(): Promise<{
  accepted: number;
  skipped_no_slug_match: number;
  errored: number;
  errors: Array<{ questionId: string; message: string }>;
}> {
  const admin = await guardAdmin();

  const { nodeIdFromSlug } = await import("@/lib/question-bank/taxonomy");
  const { classifyBankRowsForAccept } = await import("@/lib/question-bank/classify-bank-accept");
  const supabase = (await import("@/lib/supabase/server")).createAdminClient();

  // Bank rows: status=ok AND node_id IS NULL, at most ACCEPT_AT_ONCE in one press (the button says
  // so). We pull id+slug (cheap — just two columns) and process locally.
  const { data, error } = await supabase
    .from("quiz_questions")
    .select("id, concept_slug")
    .is("node_id", null)
    .eq("is_live", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(ACCEPT_AT_ONCE);
  if (error) throw new Error(`Bank query failed: ${error.message}`);

  // ── Classification (pure, unit-tested) ────────────────────
  const { toAccept, skippedIds } = classifyBankRowsForAccept(
    (data ?? []) as Array<{ id: string; concept_slug: string | null }>,
    nodeIdFromSlug
  );

  // ── Accept the matched rows in parallel ───────────────────
  // Was a sequential for-await loop — for a 50-row bank that's 50
  // sequential round-trips. Promise.all collapses the wall-clock
  // to ~max(individual round-trips). Per-row errors are still
  // recorded individually via the catch handler in each promise.
  const errors: Array<{ questionId: string; message: string }> = [];
  let accepted = 0;
  await Promise.all(
    toAccept.map(async ({ questionId, nodeId }) => {
      try {
        await acceptFlaggedQuestion(questionId, { nodeId });
        accepted++;
      } catch (err) {
        errors.push({
          questionId,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    })
  );

  if (accepted)
    await logByClerk(
      admin,
      "questions accepted",
      "question:many",
      `Accepted ${questions(accepted)} from the bank`
    );
  revalidatePath("/admin/questions/review");
  revalidatePath("/admin/curriculum");
  return {
    accepted,
    skipped_no_slug_match: skippedIds.length,
    errored: errors.length,
    errors,
  };
}

// The inputs of the actions below, checked before anything else (review finding P6).
const Id = z.string().uuid();
const Ids = z.array(Id).max(500);

// ── Preview-validation actions (rejected_questions recovery bin) ──
//
// Used by /admin/questions/preview's Reject button (soft delete)
// and /admin/questions/rejected (restore + permanent delete).
// Soft-delete is distinct from the existing actionRejectFlaggedQuestion
// which HARD-deletes; this path is reversible.

export async function actionSoftRejectQuestion(
  questionId: string,
  reason?: string
): Promise<{ rejected: boolean }> {
  Id.parse(questionId);
  z.string().max(2000).optional().parse(reason);
  const userId = await guardAdmin();
  const result = await softRejectQuestion(questionId, {
    rejectedByUserId: userId,
    reason: reason?.trim() || undefined,
  });
  revalidatePath("/admin/questions/preview");
  revalidatePath("/admin/questions/review");
  revalidatePath("/admin/questions/rejected");
  return { rejected: result.rejected };
}

export async function actionRestoreRejectedQuestion(
  rejectedId: string
): Promise<{ restored: boolean; restoredQuestionId?: string }> {
  Id.parse(rejectedId);
  await guardAdmin();
  const result = await restoreRejectedQuestion(rejectedId);
  revalidatePath("/admin/questions/preview");
  revalidatePath("/admin/questions/review");
  revalidatePath("/admin/questions/rejected");
  return result;
}

export async function actionHardDeleteRejectedQuestion(
  rejectedId: string
): Promise<{ deleted: boolean }> {
  Id.parse(rejectedId);
  const admin = await guardAdmin();
  const result = await hardDeleteRejectedQuestion(rejectedId);
  if (result.deleted)
    await logByClerk(
      admin,
      "question deleted",
      `question:${rejectedId}`,
      "Deleted a rejected question for good"
    );
  revalidatePath("/admin/questions/rejected");
  return result;
}

/** Clear the import flag on a question — used by the preview page's
 *  Approve button. Thin wrapper around acceptFlaggedQuestion(id, {})
 *  which leaves node_id alone; if the question was already ok this
 *  is a no-op write of the same status. */
export async function actionApproveQuestion(questionId: string): Promise<{ approved: boolean }> {
  Id.parse(questionId);
  await guardAdmin();
  await acceptFlaggedQuestion(questionId, {});
  revalidatePath("/admin/questions/preview");
  revalidatePath("/admin/questions/review");
  return { approved: true };
}

/** Mark a question as needs_review with a manual flag note —
 *  used by the preview page's Flag button. Distinct from Reject
 *  (which removes the question via the soft-reject bin); Flag keeps
 *  the question in the bank but surfaces it on /admin/questions/review
 *  for someone (or a re-grader) to fix. */
export async function actionFlagQuestion(
  questionId: string,
  note: string
): Promise<{ flagged: boolean }> {
  Id.parse(questionId);
  z.string().max(2000).parse(note);
  await guardAdmin();
  const trimmed = note.trim();
  if (!trimmed) throw new Error("Flag note is required.");
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("quiz_questions")
    .update({
      import_status: "needs_review",
      import_flag_type: "manual",
      import_flag_reason: trimmed,
      updated_at: new Date().toISOString(),
    })
    .eq("id", questionId);
  if (error) throw error;
  revalidatePath("/admin/questions/preview");
  revalidatePath("/admin/questions/review");
  return { flagged: true };
}

/** Bulk variants of approve / soft-reject — used by the sidebar
 *  checkbox + bulk-action bar in the preview page. Each is a
 *  parallel Promise.all over individual writes; per-row failures
 *  are collected and returned so the UI can show partial success. */
export async function actionBulkApproveQuestions(questionIds: string[]): Promise<{
  approved: number;
  errored: number;
  errors: Array<{ questionId: string; message: string }>;
}> {
  Ids.parse(questionIds);
  await guardAdmin();
  let approved = 0;
  const errors: Array<{ questionId: string; message: string }> = [];
  await Promise.all(
    questionIds.map(async (qid) => {
      try {
        await acceptFlaggedQuestion(qid, {});
        approved++;
      } catch (err) {
        errors.push({ questionId: qid, message: err instanceof Error ? err.message : String(err) });
      }
    })
  );
  revalidatePath("/admin/questions/preview");
  revalidatePath("/admin/questions/review");
  return { approved, errored: errors.length, errors };
}

export async function actionBulkSoftRejectQuestions(questionIds: string[]): Promise<{
  rejected: number;
  errored: number;
  errors: Array<{ questionId: string; message: string }>;
}> {
  Ids.parse(questionIds);
  const userId = await guardAdmin();
  let rejected = 0;
  const errors: Array<{ questionId: string; message: string }> = [];
  await Promise.all(
    questionIds.map(async (qid) => {
      try {
        const r = await softRejectQuestion(qid, { rejectedByUserId: userId });
        if (r.rejected) rejected++;
      } catch (err) {
        errors.push({ questionId: qid, message: err instanceof Error ? err.message : String(err) });
      }
    })
  );
  revalidatePath("/admin/questions/preview");
  revalidatePath("/admin/questions/review");
  revalidatePath("/admin/questions/rejected");
  return { rejected, errored: errors.length, errors };
}

/** Get the set of fields that have any history for one question.
 *  Used by the preview page to know which inline-edit slots should
 *  render an [edited] chip. Lazy — called when the admin navigates
 *  to a new question, not on initial page load. */
export async function actionGetChangedFieldsSet(questionId: string): Promise<string[]> {
  Id.parse(questionId);
  await guardAdmin();
  const set = await selectChangedFieldsSet(questionId);
  return Array.from(set);
}

/** Read the edit history for one field on one question. Used by the
 *  EditedChip popover on the preview page. Read-only — no writes,
 *  no revalidate. */
export async function actionGetFieldHistory(
  questionId: string,
  fieldKey: string
): Promise<
  Array<{
    id: string;
    createdAt: string;
    editedBy: string;
    source: string;
    before: string;
    after: string;
  }>
> {
  Id.parse(questionId);
  z.string().min(1).max(100).parse(fieldKey);
  await guardAdmin();
  return selectFieldHistory(questionId, fieldKey);
}

// ── Inspector UI actions ──────────────────────────────────────
// All Inspector server actions live in ./inspector-actions and
// ./inspector-edit-actions (the snapshot/history-touching pair).
// Both files are `"use server"` modules and consumers import from
// them directly. We DON'T re-export through this file because
// Turbopack treats `export { x } from "./mod"` in a use-server
// file as a non-async-function export and fails the cf:build (the
// error message — "Only async functions are allowed to be exported
// in a use-server file" — points at the re-export block, not the
// underlying symbol). Direct imports keep the bundler happy with
// no functional change for consumers.
