import "server-only";
/* Marks work on today's study plan done, for the two sorts that keep no run of their own: a lesson and a
 * pack of flashcards (actions.ts, src/lib/lessons/progress-actions.ts). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey } from "@/lib/student/streak";
import { MOST_KEPT, type PlanTask } from "./engine";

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

/** A task of a day to come, done today (Today, "Tomorrow starts with"): it joins today's list, given and finished
 *  today, so the plan reads it like any other work and does not give the same skill again tomorrow. A lesson or a
 *  pack is done by its own mark; a set, a review or a trial by its run, as always (work.ts taskDone). */
export async function finishAhead(
  db: SupabaseClient,
  userId: string,
  { type, skillId, skills }: Pick<PlanTask, "type" | "skillId" | "skills">
): Promise<boolean> {
  const day = dayKey(Date.now());
  const { data } = await db
    .from("study_plan_days")
    .select("tasks")
    .eq("user_id", userId)
    .eq("day", day)
    .maybeSingle();
  if (!data) return false;
  const tasks = data.tasks as PlanTask[];
  const task: PlanTask = {
    id: `${type}:${skillId}:${day}`,
    type,
    skillId,
    ...(skills ? { skills } : {}),
    why: "Ahead of its day",
    since: day,
    ...(type === "lesson" || type === "cards" ? { done: true } : {}),
  };
  if (tasks.some((t) => t.id === task.id)) return true;
  // the row holds no more; the work itself is kept all the same
  if (tasks.length >= MOST_KEPT) return false;
  const { error } = await db
    .from("study_plan_days")
    .update({ tasks: [...tasks, task] })
    .eq("user_id", userId)
    .eq("day", day);
  if (error) console.error("[study-plan] could not keep a task done ahead", error);
  return !error;
}
