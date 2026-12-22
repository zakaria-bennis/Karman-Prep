"use server";
/* A lesson on the study plan counts as done once the student opens it from the plan, and a pack of
 * flashcards once its last card is reached: neither keeps a record of its own. Everything else on the plan is done when its run is finished (work.ts). */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { untypedAdmin } from "@/lib/school/db";
import { dayKey } from "@/lib/student/streak";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import type { PlanTask } from "./engine";

const input = z.object({
  taskId: z.string().regex(/^(lesson|cards):[a-z0-9-]{1,80}:\d{4}-\d{2}-\d{2}$/),
});

export async function planTaskDoneAction(raw: unknown): Promise<{ ok: boolean }> {
  const parsed = input.safeParse(raw);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: true };
  const db = untypedAdmin();
  const { data: me } = await db.from("users").select("id").eq("clerk_id", clerkId).maybeSingle();
  if (!me) return { ok: false };
  const day = dayKey(Date.now());
  const row = db.from("study_plan_days");
  const { data } = await row.select("tasks").eq("user_id", me.id).eq("day", day).maybeSingle();
  const tasks = (data?.tasks ?? []) as PlanTask[];
  if (!tasks.some((t) => t.id === parsed.data.taskId)) return { ok: false };
  const { error } = await db
    .from("study_plan_days")
    .update({ tasks: tasks.map((t) => (t.id === parsed.data.taskId ? { ...t, done: true } : t)) })
    .eq("user_id", me.id)
    .eq("day", day);
  if (error) console.error("[study-plan] could not mark a task", error);
  return { ok: !error };
}
