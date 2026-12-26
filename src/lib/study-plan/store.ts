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
  ALL_MISTAKES,
  buildDay,
  examDue,
  packsDone,
  planOpenOnFree,
  type Focus,
  type PlanTask,
  type StoredDay,
} from "./engine";
import { readStudyChoice } from "@/lib/portal/study-choice";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import { readNotes } from "@/lib/student-memory/store";
import { loadPlanAnswers } from "./answers";
import {
  openingExam,
  studentOf,
  studyChoice,
  weekOf,
  type PlanExam,
  type PlanScore,
} from "./student";
import { focusOn, forecast, marked, workOfTask, type PlanRun } from "./work";

/** How far back the plan looks at the work: long enough for a lesson to be remembered. The packs of
 *  flashcards are remembered from the first day. */
const LOOK_BACK_DAYS = 45;

type RunRow = {
  completed_at: string;
  mode: string | null;
  skill: string | null;
  scope_skill: string | null;
  skills: string[] | null;
  trial: { multiplier: number; held: boolean } | null;
  moved: { from: number; to: number } | null;
  tested: { id: string; right: number; total: number }[] | null;
};

async function readRuns(db: SupabaseClient, clerkId: string, since: string): Promise<PlanRun[]> {
  const { data, error } = await db
    .from("quiz_runs")
    .select(
      "completed_at, mode:form->play->>mode, skill:form->play->>skillId, scope_skill:form->play->scope->>skillId, skills:form->play->scope->skillIds, trial:result->trial, moved:result->play->level, tested:result->tested72"
    )
    .eq("student_id", clerkId)
    .gte("completed_at", since)
    .order("completed_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  const idOf = (id: string | null) => (id ? currentSkillId(id) : null);
  return ((data ?? []) as unknown as RunRow[]).map((r) => ({
    day: dayKey(r.completed_at),
    mode: r.mode,
    skillId: idOf(r.skill ?? r.scope_skill),
    ...(r.trial && (r.skills ?? r.scope_skill)
      ? {
          trial: {
            skills: (r.skills ?? [r.scope_skill!]).map(currentSkillId),
            multiplier: r.trial.multiplier,
            held: r.trial.held,
          },
        }
      : {}),
    rose: !!r.moved && r.moved.to > r.moved.from,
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
    /** Every score there is, the level check's too, and the full-length exams finished. */
    scores: readonly PlanScore[];
    exams: readonly PlanExam[];
    /** student_settings.prefs: the hours and days they study. */
    prefs: unknown;
    done: { dailyDone: boolean; challengeDone: boolean };
  },
  nowMs: number
): Promise<RealHomework> {
  const today = dayKey(nowMs);
  const { userId, satDate } = input;
  const base = { classes: [], ...input.done, weeks: null, examOpensOn: null };
  try {
    const since = addDayKey(today, -LOOK_BACK_DAYS);
    const [planRead, daysRead, me, runs, read, notes] = await Promise.all([
      db.from("study_plans").select("started_on, focus").eq("user_id", userId).maybeSingle(),
      db
        .from("study_plan_days")
        .select("day, tasks")
        .eq("user_id", userId)
        .lte("day", today)
        .order("day", { ascending: false })
        .limit(600),
      db.from("users").select("goal_sat_score").eq("id", userId).maybeSingle(),
      readRuns(db, input.clerkId, `${since}T00:00:00Z`),
      loadPlanAnswers(db, input.clerkId, `${since}T00:00:00Z`),
      readNotes(userId, db, nowMs),
    ]);
    if (planRead.error) throw planRead.error;
    if (daysRead.error) throw daysRead.error;
    if (me.error) throw me.error;
    const plan = planRead.data as { started_on: string; focus: Focus | null } | null;
    const startedOn = plan?.started_on ?? today;
    const all = ((daysRead.data ?? []) as StoredDay[])
      // the plan's first version gave Endless mode as a task; it is an extra now
      .map((d) => ({
        ...d,
        tasks: d.tasks
          .filter((t) => (t.type as string) !== "endless")
          .map((t) => ({
            ...t,
            skillId: currentSkillId(t.skillId),
            ...(t.skills ? { skills: t.skills.map(currentSkillId) } : {}),
          })),
      }))
      .reverse();
    const stored = all.filter((d) => d.day >= since);
    const choice = readStudyChoice(input.prefs);
    const student = studentOf({
      today,
      levels: input.levels,
      answers: read.answers,
      toReview: read.toReview,
      runs,
      scores: input.scores,
      exams: input.exams,
      goal: (me.data as { goal_sat_score: number | null } | null)?.goal_sat_score ?? null,
      satDate,
      choice,
      packs: packsDone(all),
      notes,
    });
    const earlier = marked(
      stored.filter((d) => d.day < today),
      runs
    );
    const focus = focusOn(today, student, earlier, plan?.focus ?? null);
    let now = stored.find((d) => d.day === today);
    if (!now) {
      now = { day: today, tasks: buildDay({ day: today, student, history: earlier, focus }) };
      if (input.own) now.tasks = await keep(db, userId, startedOn, now);
    }
    if (input.own && focus && focus.week !== plan?.focus?.week) {
      const { error } = await db.from("study_plans").update({ focus }).eq("user_id", userId);
      if (error) throw error;
    }
    const [shown] = marked([now], runs);
    // a review whose misses were put right somewhere else has nothing left in it
    const open = (t: PlanTask) =>
      t.skillId === ALL_MISTAKES ? read.toReview.length > 0 : read.toReview.includes(t.skillId);
    shown.tasks = shown.tasks.map((t) =>
      t.type === "review" && !t.done && !open(t) ? { ...t, done: true } : t
    );
    const days = [...earlier, shown];
    const locked = (day: string) => input.free && !planOpenOnFree(startedOn, day);
    // to the end of next week, as far as the page steps
    const ahead = forecast({
      today,
      days,
      student,
      focus,
      count: 13 - dayStart(today).getDay(),
    });
    const taken = input.exams.map((x) => dayKey(x.completed_at));
    return {
      ...base,
      work: [...days, ...ahead].flatMap((d) =>
        d.tasks.map((t) => workOfTask(t, d.day, today, locked(d.day)))
      ),
      weekNow: weekOf(startedOn, today),
      plan: {
        examDue:
          openingExam(student.opening ?? [], today, taken) ??
          examDue({
            today,
            startedOn,
            taken,
            satDate,
            free: input.free,
            weekday: studyChoice(choice).examDay,
          }),
        examNumber: input.exams.length + 1,
        focus: (focus?.skills ?? []).flatMap((id) => skill72(id)?.name ?? []),
      },
    };
  } catch (error) {
    // the Daily 10 and the Challenge still show, and the page says the rest did not load
    console.error("[study-plan] could not load", error);
    return {
      ...base,
      work: [],
      weekNow: 1,
      failed: true,
      plan: { examDue: null, examNumber: 1, focus: [] },
    };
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
