import "server-only";
/*
 * The study plan of a Pro or Free student with no tutor or class: today's tasks, built the first time
 * the student opens the portal that day and kept, so the list never changes under them. The rules are in
 * engine.ts. A parent or an admin looking on sees the same day and writes nothing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RealHomework } from "@/lib/portal/homework";
import { dayKey } from "@/lib/student/streak";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import {
  buildDay,
  examDue,
  packsDone,
  planOpenOnFree,
  type PlanTask,
  type StoredDay,
} from "./engine";
import { forecast, marked, skillStates, workOfTask, type PlanRun } from "./work";

/** How far back the plan looks at the work: long enough for a lesson to be remembered. The packs of
 *  flashcards are remembered from the first day. */
const LOOK_BACK_DAYS = 45;

type RunRow = {
  completed_at: string;
  mode: string | null;
  skill: string | null;
  scope_skill: string | null;
  answers: { skill: string; ok: boolean }[] | null;
  tested: { id: string; right: number; total: number }[] | null;
};

async function readRuns(db: SupabaseClient, clerkId: string, since: string): Promise<PlanRun[]> {
  const { data, error } = await db
    .from("quiz_runs")
    .select(
      "completed_at, mode:form->play->>mode, skill:form->play->>skillId, scope_skill:form->play->scope->>skillId, answers:result->play->answers, tested:result->tested72"
    )
    .eq("student_id", clerkId)
    .gte("completed_at", since)
    .order("completed_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as RunRow[]).map((r) => ({
    day: dayKey(r.completed_at),
    mode: r.mode,
    skillId: r.skill ?? r.scope_skill,
    answers: r.answers ?? [],
    tested: r.tested ?? [],
  }));
}

export async function loadStudyPlan(
  db: SupabaseClient,
  input: {
    userId: string;
    clerkId: string;
    /** The student's own load: today is built and kept. */
    own: boolean;
    free: boolean;
    satDate: string | null;
    /** The 72 skills' levels by name (PortalData.skills). */
    levels: Readonly<Record<string, number>>;
    /** When each full-length exam was finished. */
    exams: readonly string[];
    done: { dailyDone: boolean; challengeDone: boolean };
  },
  nowMs: number
): Promise<RealHomework> {
  const today = dayKey(nowMs);
  const { userId, satDate } = input;
  const base = { classes: [], ...input.done, weeks: null, examOpensOn: null };
  try {
    const since = addDayKey(today, -LOOK_BACK_DAYS);
    const [planRead, daysRead, runs] = await Promise.all([
      db.from("study_plans").select("started_on").eq("user_id", userId).maybeSingle(),
      db
        .from("study_plan_days")
        .select("day, tasks")
        .eq("user_id", userId)
        .lte("day", today)
        .order("day", { ascending: false })
        .limit(600),
      readRuns(db, input.clerkId, `${since}T00:00:00Z`),
    ]);
    if (planRead.error) throw planRead.error;
    if (daysRead.error) throw daysRead.error;
    const startedOn = (planRead.data as { started_on: string } | null)?.started_on ?? today;
    const all = ((daysRead.data ?? []) as StoredDay[]).reverse();
    const stored = all.filter((d) => d.day >= since);
    const packs = packsDone(all);
    const skills = skillStates(input.levels, runs);
    let now = stored.find((d) => d.day === today);
    const earlier = marked(
      stored.filter((d) => d.day < today),
      runs
    );
    if (!now) {
      now = {
        day: today,
        tasks: buildDay({ day: today, skills, history: earlier, satDate, packs }),
      };
      if (input.own) now.tasks = await keep(db, userId, startedOn, now);
    }
    const days = [...earlier, ...marked([now], runs)];
    const locked = (day: string) => input.free && !planOpenOnFree(startedOn, day);
    // to the end of next week, as far as the page steps
    const ahead = forecast({
      today,
      days,
      skills,
      satDate,
      packs,
      count: 13 - dayStart(today).getDay(),
    });
    return {
      ...base,
      work: [...days, ...ahead].flatMap((d) =>
        d.tasks.map((t) => workOfTask(t, d.day, today, locked(d.day)))
      ),
      weekNow:
        Math.floor(
          (dayStart(today).getTime() -
            dayStart(startedOn).getTime() +
            dayStart(startedOn).getDay() * 86_400_000) /
            (7 * 86_400_000)
        ) + 1,
      plan: {
        examDue: examDue({
          today,
          startedOn,
          taken: input.exams.map((at) => dayKey(at)),
          satDate,
          free: input.free,
        }),
        examNumber: input.exams.length + 1,
      },
    };
  } catch (error) {
    // the Daily 10 and the Challenge still show, and the page says the rest did not load
    console.error("[study-plan] could not load", error);
    return { ...base, work: [], weekNow: 1, failed: true, plan: { examDue: null, examNumber: 1 } };
  }
}

/** Keeps today's list; with two tabs opened at once, both show the one that was kept first. */
async function keep(
  db: SupabaseClient,
  userId: string,
  startedOn: string,
  { day, tasks }: StoredDay
): Promise<PlanTask[]> {
  const [plan, saved] = await Promise.all([
    db
      .from("study_plans")
      .upsert(
        { user_id: userId, started_on: startedOn },
        { onConflict: "user_id", ignoreDuplicates: true }
      ),
    db
      .from("study_plan_days")
      .upsert(
        { user_id: userId, day, tasks },
        { onConflict: "user_id,day", ignoreDuplicates: true }
      )
      .select("tasks"),
  ]);
  if (plan.error) throw plan.error;
  if (saved.error) throw saved.error;
  if (saved.data?.length) return tasks;
  const first = await db
    .from("study_plan_days")
    .select("tasks")
    .eq("user_id", userId)
    .eq("day", day)
    .single();
  if (first.error) throw first.error;
  return (first.data as { tasks: PlanTask[] }).tasks;
}
