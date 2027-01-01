"use server";
/*
 * The sign-up questions' answers, kept on the account (founder, 2026-11-25: nothing is asked twice).
 * Saved when a signed-in student reaches their plan, so the portal's welcome, the cohort form and any
 * other device already know the SAT date and the goal. A parent's answers are about a student who has
 * no account yet, so they stay in the browser (lib/onboarding/known.ts) until that student has one.
 */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { mergePrefs } from "@/lib/portal/own-student";
import { CLASSES_KEY } from "@/lib/study-plan/classes";
import { classesSchema } from "@/lib/study-plan/classes-schema";
import { saveSatDate } from "@/lib/student/save-sat-date";

const answers = z.object({
  /** YYYY-MM-DD, or "" when they are not sure yet. */
  satDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  /** "1400", or "" when none was given. */
  goal: z.union([z.literal(""), z.string().regex(/^\d{3,4}$/)]),
  /** Their math and English classes; null or absent when neither was asked. */
  classes: classesSchema.nullish(),
});

export async function saveAnswersAction(input: unknown): Promise<{ ok: boolean }> {
  const parsed = answers.safeParse(input);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: true };
  await ensureUserRow(clerkId);
  const db = untypedAdmin();
  const { data: me } = await db
    .from("users")
    .select("id, role, sat_test_date, goal_sat_score")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (me?.role !== "student") return { ok: true };
  // the newest answer counts; a save that fails leaves the plan as it is without a class, and is logged there
  if (parsed.data.classes) await mergePrefs(me.id, { [CLASSES_KEY]: parsed.data.classes });
  const goal = Number(parsed.data.goal);
  // a goal the account already has is kept: a student sent here by mistake (an account that could not
  // be read for a moment, 2026-12-09) must not lose it by answering again
  const patch =
    !me.goal_sat_score && goal >= 400 && goal <= 1600 && goal % 10 === 0
      ? { goal_sat_score: goal }
      : {};
  // an SAT date the student already set in the portal is theirs to change there, not here. A first one
  // goes through the one writer of the date (save-sat-date.ts), with the account page's rule: still
  // ahead in Central, one of College Board's
  if (parsed.data.satDate && !me.sat_test_date) {
    const saved = await saveSatDate(
      clerkId,
      { testType: "sat", testDate: parsed.data.satDate, source: "onboarding" },
      patch
    );
    if (saved.ok) return { ok: true };
    if (saved.why !== "invalid") return { ok: false };
  }
  if (!Object.keys(patch).length) return { ok: true };
  const { error } = await db.from("users").update(patch).eq("clerk_id", clerkId);
  if (error) console.error("[onboarding] could not keep the answers", error);
  return { ok: !error };
}
