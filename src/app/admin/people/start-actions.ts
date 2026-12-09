"use server";
// ============================================================
// The admin's only ways to change a guarantee's saved starting score, both with a reason and logged in
// guarantee_start_events in one transaction (migration 20261208230000_guarantee_starts.sql): void it,
// optionally putting one of the student's own finished placement exams or reports in its place; or
// set one when none is live (after a void, or a report with no total). Admin only, checked on the
// server.
// ============================================================
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { adminDb } from "@/lib/admin/plans";

export type StartActionResult = { ok: true; message: string } | { ok: false; error: string };

const reason = z
  .string()
  .trim()
  .min(10, "Say why, in a sentence.")
  .max(500, "Keep the reason under 500 characters.");
const source = z.object({ source: z.enum(["placement", "report"]), sourceId: z.guid() }).strict();

const voidStartSchema = z
  .object({
    startId: z.guid(),
    reason,
    replaceWith: source.optional(),
  })
  .strict();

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
    });
    if (error) {
      if (/no live start/.test(error.message))
        return { ok: false, error: "That start was already voided." };
      if (/replacement/.test(error.message))
        return { ok: false, error: "That is not this student's finished exam or report." };
      console.error("[admin/start] void failed:", error.message);
      return { ok: false, error: "Something went wrong. Nothing was changed." };
    }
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
    from: source,
    // the score the admin's screen showed: a report's numbers can change under the admin
    shownScore: z.number().int().min(400).max(1600),
  })
  .strict();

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
      p_source_id: v.data.from.sourceId,
      p_shown_score: v.data.shownScore,
      p_reason: v.data.reason,
      p_admin: admin.clerkId,
    });
    if (error) {
      if (/already live/.test(error.message))
        return { ok: false, error: "This student already has a start. Void it first." };
      if (/numbers changed/.test(error.message))
        return {
          ok: false,
          error: "Nothing was saved: the numbers on that report changed. Reload and look again.",
        };
      if (/not this student/.test(error.message))
        return { ok: false, error: "That is not this student's finished exam or report." };
      console.error("[admin/start] set failed:", error.message);
      return { ok: false, error: "Something went wrong. Nothing was changed." };
    }
    revalidatePath("/admin/people", "layout");
    revalidatePath("/admin/claims");
    return { ok: true, message: "Start set." };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: err.message };
    console.error("[admin/start]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}
