"use server";

// Server actions for generated questions (admin only, never students; founder, 2026-11-22 round 2).
// Each validates its input with Zod and checks the admin role on the server first.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { logAdmin, type OnlyKept } from "@/lib/admin/portal/activity";
import {
  generatedAmong,
  putBackPulled,
  reportGeneratedQuestion,
  type PulledOut,
} from "@/lib/generator/admin";
import { gradedReadyCount, gradedUnsorted, setGradedShown } from "@/lib/generator/switch";

export type GeneratedActionResult = { ok: true } | { ok: false; error: string };

const fail = (err: unknown, fallback: string): GeneratedActionResult => {
  if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
  console.error("[admin/generated]", err);
  return { ok: false, error: err instanceof Error ? err.message : fallback };
};

const reportSchema = z.object({
  questionId: z.string().uuid(),
  reason: z.string().trim().min(1, "Say what is wrong").max(500),
});

/** Report a bad generated question: it leaves every pool at once. `undo` is what putBackGenerated needs. */
export async function reportGenerated(
  input: unknown
): Promise<{ ok: true; undo?: PulledOut } | { ok: false; error: string }> {
  const v = reportSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const undo = await reportGeneratedQuestion(v.data.questionId, v.data.reason, admin.clerkId);
    await logAdmin(
      admin,
      "question pulled",
      `question:${v.data.questionId}`,
      `Pulled out a generated question: ${v.data.reason}`
    );
    // no revalidatePath: it draws the page he is on again, without this question, and takes what was said and its Undo
    return { ok: true, undo };
  } catch (err) {
    return fail(err, "The report could not be saved.");
  }
}

const backSchema = z.object({
  questionId: z.string().uuid(),
  undo: z.object({
    reportId: z.string().uuid().nullable(),
    was: z.object({
      import_status: z.enum(["ok", "needs_review"]).nullable(),
      publish_status: z.string().min(1).max(60),
    }),
  }),
});

/** Undo of the report above: the question is in the pools it was in, and its report is gone. */
export async function putBackGenerated(input: unknown): Promise<GeneratedActionResult> {
  const v = backSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Check the question." };
  try {
    const admin = await requireAdmin();
    await putBackPulled(v.data.questionId, v.data.undo);
    await logAdmin(
      admin,
      "question put back" satisfies OnlyKept,
      `question:${v.data.questionId}`,
      "Put back a generated question"
    );
    return { ok: true };
  } catch (err) {
    return fail(err, "It could not be put back.");
  }
}

const switchSchema = z.object({ on: z.boolean() });

/** His release switch: graded generated questions reach students (on) or not (off). Ungraded ones
 *  never do, whatever it says (src/lib/generator/gate.ts). */
export async function setGradedRelease(input: unknown): Promise<GeneratedActionResult> {
  const v = switchSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Check the switch." };
  try {
    const admin = await requireAdmin();
    // nothing to release: refused here too, not only by the disabled button
    if (v.data.on && (await gradedReadyCount()) === 0)
      return { ok: false, error: "No graded questions are ready yet." };
    if (v.data.on && (await gradedUnsorted()))
      return {
        ok: false,
        error: "These questions are still filed under the older list of skills. Sort them first.",
      };
    await setGradedShown(v.data.on, admin.clerkId);
    await logAdmin(
      admin,
      "graded questions",
      "switch:graded",
      v.data.on ? "Turned graded questions on for students" : "Turned graded questions off"
    );
    revalidatePath("/admin/settings");
    revalidatePath("/admin/bank/review");
    return { ok: true };
  } catch (err) {
    return fail(err, "The switch could not be saved.");
  }
}

const marksSchema = z.object({ questionIds: z.array(z.string().uuid()).max(500) });

/** Which of these questions are generated, for the "Generated" mark; empty for anyone but an admin. */
export async function generatedMarks(input: unknown): Promise<string[]> {
  const v = marksSchema.safeParse(input);
  if (!v.success) return [];
  return generatedAmong(v.data.questionIds);
}
