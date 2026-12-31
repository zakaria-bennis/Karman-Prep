"use server";

/*
 * Score reports, from the student's side: the reports already uploaded, and correcting the scores that
 * were read. The upload itself is the route /api/score-report (a file is too big for an action).
 * Admin: the verdict an admin gives after looking.
 */
import { z } from "zod";
import { adminOrNull } from "@/lib/auth/admin-guard";
import { SCORE_REPORT } from "./copy";
import { correctionSchema, type ReportForStudent } from "./rules";
import {
  correctReport,
  ownerFor,
  ownerOfReport,
  reportsFor,
  reviewReport,
  type ReviewOutcome,
} from "./store";

const listSchema = z.object({ seat: z.string().uuid().optional() }).strict();

export async function actionMyReports(
  input: unknown
): Promise<{ ok: true; reports: ReportForStudent[] } | { ok: false }> {
  const parsed = listSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const who = await ownerFor(parsed.data.seat);
  if (!who.ok) return { ok: false };
  return { ok: true, reports: await reportsFor(who.owner) };
}

export async function actionCorrectReport(
  input: unknown
): Promise<{ ok: true; report: ReportForStudent } | { ok: false; error: string }> {
  const parsed = correctionSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the scores: the two sections add up to the total." };
  const who = await ownerOfReport(parsed.data.id, parsed.data.seat);
  if (!who.ok) return { ok: false, error: "Sign in again to make changes." };
  const saved = await correctReport(who.owner, parsed.data);
  if (saved.ok) return saved;
  // after the plan, in the claim window: the starting report stays as it is (the route's own sentence)
  if (saved.locked) return { ok: false, error: SCORE_REPORT.upload.locked };
  if (saved.refused)
    return { ok: false, error: "Score reports are for Cohort, Private and Pro students." };
  return { ok: false, error: "That didn't save. Try again in a moment." };
}

const reviewSchema = z
  .object({
    id: z.string().uuid(),
    verdict: z.enum(["real", "fake"]),
    // the total the admin's screen showed: the start is saved only on that exact number
    shownTotal: z.number().int().min(400).max(1600).nullable(),
  })
  .strict();

export async function actionReviewReport(input: unknown): Promise<ReviewOutcome> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const admin = await adminOrNull();
  if (!admin) return { ok: false };
  return reviewReport(parsed.data.id, parsed.data.verdict, admin.clerkId, parsed.data.shownTotal);
}
