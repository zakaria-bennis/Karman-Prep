import "server-only";
/* Marks work on today's study plan done, for the two sorts that keep no run of their own: a lesson and a
 * pack of flashcards (actions.ts, src/lib/lessons/progress-actions.ts). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey } from "@/lib/student/streak";
import { MOST_KEPT, type PlanTask, type StoredDay } from "./engine";

/** Marks it on today's list. Past midnight, on a page left open, today has no list yet: it is marked on the
 *  last list there is, with the day it was finished, so the new day's list does not carry it on and the streak
 *  counts the true day. False when that list holds no such task, or it could not be saved. */
export async function finishPlanTask(
  db: SupabaseClient,
  userId: string,
  which: (task: PlanTask) => boolean,
  /** The student's own (student/own-day.ts). */
  zone: string
): Promise<boolean> {
  const today = dayKey(Date.now(), zone);
  const { data } = await db
    .from("study_plan_days")
    .select("day, tasks")
    .eq("user_id", userId)
    .lte("day", today)
    .order("day", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return false;
  const { day, tasks } = data as StoredDay;
  if (!tasks.some(which)) return false;
  if (tasks.every((t) => !which(t) || t.done)) return true;
  const done = {
    done: true,
    doneAt: new Date().toISOString(),
    ...(day === today ? {} : { doneOn: today }),
  };
  const { error } = await db
    .from("study_plan_days")
    .update({ tasks: tasks.map((t) => (which(t) && !t.done ? { ...t, ...done } : t)) })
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
  { type, skillId, skills }: Pick<PlanTask, "type" | "skillId" | "skills">,
  zone: string
): Promise<boolean> {
  const day = dayKey(Date.now(), zone);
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
    ...(type === "lesson" || type === "cards"
      ? { done: true, doneAt: new Date().toISOString() }
      : {}),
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
