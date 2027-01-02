"use server";
// ============================================================
// The admin's only ways to change a guarantee's saved starting score, both with a reason and logged in
// guarantee_start_events in one transaction (migration 20261208230000_guarantee_starts.sql): void it,
// optionally putting one of the student's own finished placement exams or reports in its place; or
// set one when none is live (after a void, or a report with no total), from such an exam or report or
// from a score the admin typed after reading the report by eye. Each names the exact score the admin
// was shown: if a report's numbers changed under the admin, nothing is saved. Admin only, checked on
// the server.
// ============================================================
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { logAbout } from "@/lib/admin/portal/act-log";
import { adminDb } from "@/lib/admin/plans";

export type StartActionResult = { ok: true; message: string } | { ok: false; error: string };

const reason = z
  .string()
  .trim()
  .min(10, "Say why, in a sentence.")
  .max(500, "Keep the reason under 500 characters.");
const source = z.object({ source: z.enum(["placement", "report"]), sourceId: z.guid() }).strict();
// a score the admin typed: a whole score from 400 to 1600 in steps of 10 (the database checks it too)
const typed = z.object({ source: z.literal("admin") }).strict();
const score = z.number().int().min(400).max(1600);
const CHANGED = "Nothing was saved: the numbers on that report changed. Reload and look again.";

const voidStartSchema = z
  .object({
    startId: z.guid(),
    reason,
    replaceWith: source.optional(),
    // the replacement's score as the admin's screen showed it
    shownScore: score.optional(),
  })
  .strict()
  .refine((v) => !v.replaceWith || v.shownScore !== undefined, "Choose the replacement again.");

/** Whose start it is, for the log; empty when unread, or for a student who exists only as a seat. */
async function studentOf(startId: string): Promise<string> {
  const { data } = await Promise.resolve(
    adminDb().from("guarantee_starts").select("student_clerk_id").eq("id", startId).maybeSingle()
  ).catch(() => ({ data: null }));
  return (data as { student_clerk_id: string | null } | null)?.student_clerk_id ?? "";
}

export async function actionVoidStart(input: unknown): Promise<StartActionResult> {
  const v = voidStartSchema.safeParse(input);
  if (!v.success)
    return { ok: false, error: v.error.issues[0]?.message ?? "Check the form and try again." };
  try {
    const admin = await requireAdmin();
    const { error } = await adminDb().rpc("void_guarantee_start", {
      p_start: v.data.startId,
      p_reason: v.data.reason,
      p_admin: admin.clerkId,
      p_source: v.data.replaceWith?.source ?? null,
      p_source_id: v.data.replaceWith?.sourceId ?? null,
      p_shown_score: v.data.shownScore ?? null,
    });
    if (error) {
      if (/no live start/.test(error.message))
        return { ok: false, error: "That start was already voided." };
      if (/numbers changed/.test(error.message)) return { ok: false, error: CHANGED };
      if (/replacement/.test(error.message))
        return { ok: false, error: "That is not this student's finished exam or report." };
      console.error("[admin/start] void failed:", error.message);
      return { ok: false, error: "Something went wrong. Nothing was changed." };
    }
    await logAbout(
      admin,
      "start voided",
      { clerk: await studentOf(v.data.startId) },
      (name) =>
        `${v.data.replaceWith ? `Replaced the starting score of ${name} with ${v.data.shownScore}` : `Voided the starting score of ${name}`}. Why: ${v.data.reason}`
    );
    revalidatePath("/admin/people", "layout");
    return {
      ok: true,
      message: v.data.replaceWith ? "Start replaced." : "Start voided.",
    };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: err.message };
    console.error("[admin/start]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

const setStartSchema = z
  .object({
    // the student's account, or the seat for a student who exists only as a seat
    who: z.union([
      z.object({ clerkId: z.string().trim().min(1).max(200) }).strict(),
      z.object({ seatId: z.guid() }).strict(),
    ]),
    reason,
    from: z.union([source, typed]),
    // the score the admin's screen showed (a report's numbers can change under the admin), or the
    // score the admin typed
    shownScore: score,
  })
  .strict()
  .refine((v) => v.from.source !== "admin" || v.shownScore % 10 === 0, {
    message: "Type the score from the report, from 400 to 1600, in steps of 10.",
  });

export async function actionSetStart(input: unknown): Promise<StartActionResult> {
  const v = setStartSchema.safeParse(input);
  if (!v.success)
    return { ok: false, error: v.error.issues[0]?.message ?? "Check the form and try again." };
  try {
    const admin = await requireAdmin();
    const { error } = await adminDb().rpc("admin_set_guarantee_start", {
      p_clerk: "clerkId" in v.data.who ? v.data.who.clerkId : null,
      p_seat: "seatId" in v.data.who ? v.data.who.seatId : null,
      p_source: v.data.from.source,
      p_source_id: "sourceId" in v.data.from ? v.data.from.sourceId : null,
      p_shown_score: v.data.shownScore,
      p_reason: v.data.reason,
      p_admin: admin.clerkId,
    });
    if (error) {
      if (/already live/.test(error.message))
        return { ok: false, error: "This student already has a start. Void it first." };
      if (/numbers changed/.test(error.message)) return { ok: false, error: CHANGED };
      if (/steps of 10/.test(error.message))
        return {
          ok: false,
          error: "Type the score from the report, from 400 to 1600, in steps of 10.",
        };
      if (/not this student/.test(error.message))
        return { ok: false, error: "That is not this student's finished exam or report." };
      console.error("[admin/start] set failed:", error.message);
      return { ok: false, error: "Something went wrong. Nothing was changed." };
    }
    await logAbout(
      admin,
      "start set",
      { clerk: "clerkId" in v.data.who ? v.data.who.clerkId : "" },
      (name) => `Set the starting score of ${name} to ${v.data.shownScore}. Why: ${v.data.reason}`
    );
    revalidatePath("/admin/people", "layout");
    revalidatePath("/admin/claims");
    return { ok: true, message: "Start set." };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: err.message };
    console.error("[admin/start]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}
