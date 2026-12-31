"use server";
/* Saves where the student is in a lesson, after every step. Finishing a skill's lesson also ticks it off
 * today's study plan, wherever it was opened from. */
import { safeTimeZone } from "@/lib/daily-ten/day";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { untypedAdmin } from "@/lib/school/db";
import { currentSkillId, isSkill72Id } from "@/lib/skills/ids72";
import { finishPlanTask } from "@/lib/study-plan/finish";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { isGrammarId } from "./grammar";
import { keepLessonProgress } from "./progress";

const partId = z.string().regex(/^[a-z0-9-]{1,60}$/);
const input = z
  .object({
    lesson: z
      .string()
      .refine((id) => isSkill72Id(id) || isGrammarId(id))
      .transform(currentSkillId),
    place: z
      .string()
      .regex(/^[a-z0-9-]{1,60}:\d{1,3}$/)
      .nullable(),
    parts: z.array(partId).max(20),
    done: z.boolean(),
  })
  .strict();

export async function saveLessonAction(raw: unknown): Promise<{ ok: boolean }> {
  const parsed = input.safeParse(raw);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  // someone looking at a student's portal changes nothing in it
  if (isImpersonating) return { ok: true };
  const db = untypedAdmin();
  const { data: me } = await db
    .from("users")
    .select("id, time_zone")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!me) return { ok: false };
  const { lesson, ...next } = parsed.data;
  const ok = await keepLessonProgress(db, me.id as string, lesson, next);
  if (next.done && isSkill72Id(lesson))
    await finishPlanTask(
      db,
      me.id as string,
      (t) => t.type === "lesson" && t.skillId === lesson,
      safeTimeZone(me.time_zone as string | null)
    );
  return { ok };
}
