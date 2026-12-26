"use server";

// The founder's decision on one generated question: approve, reject or "needs fixing", with a note.
// Stored only in generated_question_reviews: nothing here changes what students see (the hide switch
// in admin_switches stays the only control) and nothing writes to quiz_questions or its tags.
// Zod first, then the real admin role, both on the server.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { adb } from "@/lib/admin/portal/db";
import { currentSkillId, isSkill72Id } from "@/lib/skills/ids72";

export type ReviewResult = { ok: true } | { ok: false; error: string };

const VERDICTS = ["approved", "rejected", "needs_fixing"] as const;

const decideSchema = z.object({
  questionId: z.string().uuid(),
  verdict: z.enum(VERDICTS),
  note: z.string().trim().max(2000, "Keep the note under 2,000 characters.").optional(),
  skillId: z.string().refine(isSkill72Id, "Unknown skill.").transform(currentSkillId),
});

export async function decideGenerated(input: unknown): Promise<ReviewResult> {
  const v = decideSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the decision." };
  const { questionId, verdict, note, skillId } = v.data;
  if (verdict === "needs_fixing" && !note) return { ok: false, error: "Say what needs fixing." };
  try {
    const admin = await requireAdmin();
    const db = adb();
    const { data: q } = await db
      .from("quiz_questions")
      .select("id, origin, difficulty_level")
      .eq("id", questionId)
      .maybeSingle();
    if (!q || q.origin !== "generated")
      return { ok: false, error: "Only generated questions are reviewed here." };
    const level =
      typeof q.difficulty_level === "number" && q.difficulty_level >= 1 && q.difficulty_level <= 7
        ? q.difficulty_level
        : null;
    const now = new Date().toISOString();
    const { error } = await db.from("generated_question_reviews").upsert({
      question_id: questionId,
      verdict,
      note: note || null,
      skill_id: skillId,
      level,
      reviewed_by: admin.userId,
      reviewed_at: now,
    });
    if (error) return { ok: false, error: "The decision could not be saved." };
    return { ok: true };
  } catch (err) {
    if (err instanceof AdminRequiredError)
      return { ok: false, error: "Only admins can review questions." };
    console.error("[admin/review]", err);
    return { ok: false, error: "The decision could not be saved." };
  }
}

const undoSchema = z.object({ questionId: z.string().uuid() });

/** Takes back the last decision on a question (the Undo after a slip). */
export async function undoDecision(input: unknown): Promise<ReviewResult> {
  const v = undoSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Check the question." };
  try {
    await requireAdmin();
    const { error } = await adb()
      .from("generated_question_reviews")
      .delete()
      .eq("question_id", v.data.questionId);
    if (error) return { ok: false, error: "Could not undo." };
    return { ok: true };
  } catch (err) {
    if (err instanceof AdminRequiredError)
      return { ok: false, error: "Only admins can review questions." };
    return { ok: false, error: "Could not undo." };
  }
}
