/*
 * Admin views of generated questions (founder, 2026-11-22 round 2). Students never reach any of this:
 * every function here returns nothing unless the caller is a real admin (users.role, not the "view as"
 * lens), checked on the server. Server only.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminOrNull } from "@/lib/auth/admin-guard";
import { safeAuth } from "@/lib/auth/dev-auth";
import { accountRow } from "@/lib/student/account";
import { createAdminClient } from "@/lib/supabase/server";
import { skill72 } from "@/lib/skills/ids72";
import { HIDE } from "./persist";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type OriginCounts = Record<string, { original: number; generated: number }>;

/** What an admin sees about generated questions in the portal; null for everyone else. */
export interface GeneratedAdminView {
  /** Live practice questions behind each of the skills, by skill name; null when they could not be
   *  read in time (the Library then shows its usual count). */
  counts: OriginCounts | null;
}

const COUNTS_FRESH_MS = 5 * 60_000;
let countsCache: { counts: OriginCounts; at: number } | null = null;
/** When the view last failed to answer (the portal then skips it for COUNTS_FRESH_MS). */
let viewFailedAt = 0;
/** The view read in progress, shared by every caller that asks meanwhile. */
let viewReading: Promise<OriginCounts | null> | null = null;

const freshCounts = () =>
  countsCache && Date.now() - countsCache.at < COUNTS_FRESH_MS ? countsCache.counts : null;

/** The skill72_origin_counts view (migration 20261122060000), one read at a time; kept when it
 *  answers, null when it does not (it can run into the database's statement timeout). */
function readView(client: SupabaseClient): Promise<OriginCounts | null> {
  viewReading ??= (async () => {
    try {
      const { data, error } = await client
        .from("skill72_origin_counts")
        .select("skill_id, origin, questions");
      if (error || !data) {
        viewFailedAt = Date.now();
        return null;
      }
      const out: OriginCounts = {};
      for (const row of data as { skill_id: string; origin: string; questions: number }[]) {
        const name = skill72(row.skill_id)?.name;
        if (!name) continue;
        const entry = (out[name] ??= { original: 0, generated: 0 });
        if (row.origin === "generated") entry.generated += row.questions;
        else entry.original += row.questions;
      }
      countsCache = { counts: out, at: Date.now() };
      return out;
    } catch {
      viewFailedAt = Date.now();
      return null;
    } finally {
      viewReading = null;
    }
  })();
  return viewReading;
}

/** The portal's counts: kept ones, or the view; null when unreadable, and for five minutes after the
 *  view failed. (Portal load, 2026-12-05: a skill-by-skill count, 144 queries, ran on every admin
 *  portal load while the view timed out and held the founder's portal for over 40 seconds; it is
 *  gone.) */
export async function portalOriginCounts(): Promise<OriginCounts | null> {
  const kept = freshCounts();
  if (kept) return kept;
  if (Date.now() - viewFailedAt < COUNTS_FRESH_MS) return null;
  return readView(db());
}

/** The admin's view for the portal, or null when the viewer is not an admin. Its counts are null
 *  when they could not be read (or `limit` gave up on them): the Library then shows its usual single
 *  count, never made-up zeros, and the viewer still counts as an admin. */
export async function generatedAdminView(
  limit: (counts: Promise<OriginCounts | null>) => Promise<OriginCounts | null> = (counts) => counts
): Promise<GeneratedAdminView | null> {
  // the account row the page reads anyway says who is plainly no admin; an admin is checked in full
  const { userId } = await safeAuth();
  const row = userId ? await accountRow(userId).catch(() => null) : null;
  if (!userId || (row && row.role !== "admin") || !(await adminOrNull())) return null;
  return { counts: await limit(portalOriginCounts()) };
}

/** Forget kept counts and failures (tests only). */
export function forgetOriginCounts(): void {
  countsCache = null;
  viewFailedAt = 0;
  viewReading = null;
}

/** Which of these questions are generated: for the admin's "Generated" mark. Empty for non-admins. */
export async function generatedAmong(questionIds: readonly string[]): Promise<string[]> {
  if (!questionIds.length || !(await adminOrNull())) return [];
  const out: string[] = [];
  const ids = [...new Set(questionIds)];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db()
      .from("quiz_questions")
      .select("id")
      .eq("origin", "generated")
      .in("id", ids.slice(i, i + 200));
    for (const row of (data ?? []) as { id: string }[]) out.push(row.id);
  }
  return out;
}

/** What pulling a question out changed, so that it can be put back as it was. */
export interface PulledOut {
  reportId: string | null;
  was: { import_status: string | null; publish_status: string };
}

/** Pulls a generated question out of every pool and keeps the admin's reason. Originals are refused. */
export async function reportGeneratedQuestion(
  questionId: string,
  reason: string,
  reportedBy: string
): Promise<PulledOut> {
  const client = db();
  const { data, error } = await client
    .from("quiz_questions")
    .select("id, origin, import_status, publish_status")
    .eq("id", questionId)
    .maybeSingle();
  if (error || !data) throw new Error("That question was not found");
  if ((data as { origin: string }).origin !== "generated")
    throw new Error("Only generated questions can be reported here");
  const hide = await client.from("quiz_questions").update(HIDE).eq("id", questionId);
  if (hide.error) throw new Error("The question could not be hidden");
  // the reason is kept when the reports table exists; the question is hidden either way
  const reportId = await client
    .from("generated_question_reports")
    .insert({ question_id: questionId, reported_by: reportedBy, reason })
    .select("id")
    .single()
    .then(
      (r) => (r.data as { id: string } | null)?.id ?? null,
      () => null
    );
  const { import_status, publish_status } = data as unknown as PulledOut["was"];
  return { reportId, was: { import_status, publish_status } };
}

/** Takes a pull back: the question is as it was before, and its report is gone. One that changed since stays. */
export async function putBackPulled(questionId: string, { reportId, was }: PulledOut) {
  const client = db();
  const { data, error } = await client
    .from("quiz_questions")
    .update(was)
    .eq("id", questionId)
    .eq("origin", "generated")
    .eq("import_status", HIDE.import_status)
    .eq("publish_status", HIDE.publish_status)
    .select("id");
  if (error) throw new Error("It could not be put back");
  if (!data?.length) throw new Error("It was changed since, so it stays as it is");
  if (!reportId) return;
  const gone = await client
    .from("generated_question_reports")
    .delete()
    .eq("id", reportId)
    .eq("question_id", questionId);
  if (gone.error) throw new Error("It is back, but its report is still on Reports");
}
