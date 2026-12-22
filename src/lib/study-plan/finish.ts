import "server-only";
/* Marks work on today's study plan done, for the two sorts that keep no run of their own: a lesson and a
 * pack of flashcards (actions.ts, src/lib/lessons/progress-actions.ts). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey } from "@/lib/student/streak";
import type { PlanTask } from "./engine";

/** False when today's list holds no such task, or it could not be saved. */
export async function finishPlanTask(
  db: SupabaseClient,
  userId: string,
  which: (task: PlanTask) => boolean
): Promise<boolean> {
  const day = dayKey(Date.now());
  const { data } = await db
    .from("study_plan_days")
    .select("tasks")
    .eq("user_id", userId)
    .eq("day", day)
    .maybeSingle();
  const tasks = (data?.tasks ?? []) as PlanTask[];
  if (!tasks.some(which)) return false;
  if (tasks.every((t) => !which(t) || t.done)) return true;
  const { error } = await db
    .from("study_plan_days")
    .update({ tasks: tasks.map((t) => (which(t) ? { ...t, done: true } : t)) })
    .eq("user_id", userId)
    .eq("day", day);
  if (error) console.error("[study-plan] could not mark a task", error);
  return !error;
}
