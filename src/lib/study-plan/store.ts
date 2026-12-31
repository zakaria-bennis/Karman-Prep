import "server-only";
/*
 * The study plan of a Pro or Free student with no tutor or Cohort, a school class's among them: today's tasks, built the first time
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
  type ExamGoal,
  type Focus,
  type PlanTask,
  type StoredDay,
} from "./engine";
import { readClasses } from "./classes";
import { readStudyChoice } from "@/lib/portal/study-choice";
import { countCardsBack } from "@/lib/vocabulary/returns-store";
import { nextExam } from "@/lib/exams/placement";
import { WHOLE_REVIEW } from "@/lib/play/scopes-before";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import { notesOf, type NoteRow } from "@/lib/student-memory/store";
import type { PlanAnswers } from "./answers";
import { fitBeside } from "./beside-class";
import type { ProGuaranteeView } from "@/lib/pro-guarantee/store";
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

/** A quiz as the plan reads it. */
export type PlanRunRow = {
  completed_at: string | null;
  mode: string | null;
  scope: string | null;
  skill: string | null;
  scope_skill: string | null;
  skills: string[] | null;
  trial: { multiplier: number; held: boolean; answered?: number; counted?: boolean } | null;
  moved: { from: number; to: number } | null;
  tested: { id: string; right: number; total: number }[] | null;
  total?: number | null;
  /** A mistake set's: how many were answered. */
  answered?: number | null;
};

const idOf = (id: string | null) => (id ? currentSkillId(id) : null);

/** A mistake set handed in with more left blank than answered: it does not check "Mistakes to fix" off. */
const mostlyBlank = ({ answered, total }: PlanRunRow) =>
  answered != null && answered * 2 < (total ?? 0);

/** The runs finished since `since`, newest first, each on the student's own day (`zone`). */
export const planRuns = (rows: readonly PlanRunRow[], since: string, zone?: string): PlanRun[] =>
  rows
    .filter(
      (r): r is PlanRunRow & { completed_at: string } =>
        r.completed_at !== null && Date.parse(r.completed_at) >= Date.parse(since)
    )
    .sort((a, b) => Date.parse(b.completed_at) - Date.parse(a.completed_at))
    .slice(0, 300)
    .map((r) => ({
      day: dayKey(r.completed_at, zone),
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
      ...(r.trial?.counted === false ? { blank: true } : {}),
      ...(r.scope === WHOLE_REVIEW && !mostlyBlank(r) ? { whole: true } : {}),
      rose: !!r.moved && r.moved.to > r.moved.from,
      tested: (r.tested ?? []).map((t) => ({ ...t, id: currentSkillId(t.id) })),
    }));

/** When the plan's look back begins. */
export const planSince = (nowMs: number) =>
  `${addDayKey(dayKey(nowMs), -LOOK_BACK_DAYS)}T00:00:00Z`;

/** What the plan is built from: the portal's own reads (portal/student-rows.ts) and its answers
 *  (answers.ts loadPlanAnswers, from planSince). Any that failed leaves the plan not loaded. */
export interface PlanReads {
  account: Promise<{
    goal_sat_score: number | null;
    study_plans: { started_on: string; focus: Focus | null } | null;
    /** Newest first. */
    study_plan_days: readonly StoredDay[];
    student_notes: readonly NoteRow[];
    lesson_progress?: readonly { lesson_id: string; done_at: string | null }[];
  }>;
  runs: Promise<readonly PlanRunRow[]>;
  answers: Promise<PlanAnswers>;
  /** Where the student stands with the Pro guarantee, when the plan is one it could cover. */
  guarantee?: Promise<ProGuaranteeView | null> | null;
}

/** The exams the plan must fit in, while the Pro guarantee is running. */
const examGoalOf = (view: ProGuaranteeView | null | undefined): ExamGoal | null => {
  const s = view?.standing;
  const exams = s?.items.find((i) => i.key === "exams");
  return s?.phase === "working" && s.startDay && s.lastDay && exams
    ? { startDay: s.startDay, lastDay: s.lastDay, exams: exams.of }
    : null;
};

export async function loadStudyPlan(
  db: SupabaseClient,
  input: {
    userId: string;
    clerkId: string;
    /** The student's own load: today is built and kept. */
    own: boolean;
    free: boolean;
    /** When a Cohort student's Pro opened: the plan starts that day (founder, 2026-12-30), and its days and
     *  weeks count from then, whatever they did on Free before. */
    opened?: string;
    satDate: string | null;
    /** The skills' levels by name (PortalData.skills). */
    levels: Readonly<Record<string, number>>;
    /** Every score there is, the level check's too, and the full-length exams finished. */
    scores: readonly PlanScore[];
    exams: readonly PlanExam[];
    /** student_settings.prefs: the hours and days they study. */
    prefs: unknown;
    done: { dailyDone: boolean; challengeDone: boolean };
    /** The minutes of a day a school class's homework takes (beside-class.ts). */
    beside?: Promise<(day: string) => number>;
    /** On Free since their school's time ended (plans/free-start.ts): the open days count from then. */
    freeFrom?: string;
    /** The student's own time zone: a new list comes at their midnight (student/own-day.ts). Central without it. */
    zone?: string;
  },
  reads: PlanReads,
  nowMs: number
): Promise<RealHomework> {
  const { userId, satDate, zone } = input;
  const today = dayKey(nowMs, zone);
  const base = { classes: [], ...input.done, weeks: null, examOpensOn: null };
  try {
    const since = addDayKey(today, -LOOK_BACK_DAYS);
    const [account, runRows, read, guarantee, taken] = await Promise.all([
      reads.account,
      reads.runs,
      reads.answers,
      reads.guarantee,
      input.beside,
    ]);
    const runs = planRuns(runRows, planSince(nowMs), zone);
    const plan = account.study_plans;
    const opened = input.opened ? dayKey(input.opened, zone) : "";
    const first = plan?.started_on ?? today;
    const startedOn = first > opened ? first : opened;
    const all = account.study_plan_days
      .filter((d) => d.day <= today)
      .slice(0, 600)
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
    const stored = all.filter((d) => d.day >= since && d.day >= opened);
    // what was done before it opened still shows on its day
    const before = marked(
      all.filter((d) => d.day >= since && d.day < opened),
      runs
    ).map((d) => ({ ...d, tasks: d.tasks.filter((t) => t.done) }));
    const choice = readStudyChoice(input.prefs);
    const student = studentOf({
      today,
      levels: input.levels,
      answers: read.answers,
      toReview: read.toReview,
      runs,
      scores: input.scores,
      exams: input.exams,
      goal: account.goal_sat_score ?? null,
      satDate,
      choice,
      classes: readClasses(input.prefs),
      packs: packsDone(all),
      notes: notesOf(account.student_notes),
    });
    /** A day's tasks beside its homework. */
    const fit = (tasks: PlanTask[], day: string) =>
      fitBeside(tasks, student.size, taken?.(day) ?? 0);
    const earlier = marked(
      stored.filter((d) => d.day < today),
      runs
    );
    const focus = focusOn(today, student, earlier, plan?.focus ?? null);
    let now = stored.find((d) => d.day === today);
    if (!now) {
      const cardsBack = await countCardsBack(db, input.clerkId, today);
      const made = { ...student, cardsBack };
      // a lesson finished since midnight, before today had a list, is done on it
      const learned = new Set(
        (account.lesson_progress ?? [])
          .filter((l) => l.done_at && dayKey(l.done_at, zone) === today)
          .map((l) => currentSkillId(l.lesson_id))
      );
      now = {
        day: today,
        tasks: fit(
          buildDay({ day: today, student: made, history: earlier, focus }).map((t) =>
            t.type === "lesson" && learned.has(t.skillId) ? { ...t, done: true } : t
          ),
          today
        ),
      };
      if (input.own) now.tasks = await keep(db, userId, startedOn, now);
    }
    if (input.own && focus && focus.week !== plan?.focus?.week) {
      const { error } = await db.from("study_plans").update({ focus }).eq("user_id", userId);
      if (error) throw error;
    }
    const [shown] = marked([now], runs);
    // a review whose misses were put right somewhere else has nothing left in it
    const open = (t: PlanTask) =>
      t.skillId === ALL_MISTAKES ? read.mistakesLeft : read.toReview.includes(t.skillId);
    // homework given since the list was made takes its place too
    shown.tasks = fit(
      shown.tasks.map((t) =>
        t.type === "review" && !t.done && !open(t) ? { ...t, done: true } : t
      ),
      today
    );
    const days = [...earlier, shown];
    const freeDay = input.freeFrom ? dayKey(input.freeFrom, zone) : startedOn;
    const locked = (day: string) =>
      input.free && !planOpenOnFree(freeDay > startedOn ? freeDay : startedOn, day);
    // to the end of next week, as far as the page steps
    const ahead = forecast({
      today,
      days,
      student,
      focus,
      count: 13 - dayStart(today).getDay(),
    }).map((d) => ({ ...d, tasks: fit(d.tasks, d.day) }));
    const sat = input.exams.map((x) => dayKey(x.completed_at, zone));
    return {
      ...base,
      work: [...before, ...days, ...ahead].flatMap((d) =>
        d.tasks.map((t) => workOfTask(t, d.day, today, locked(d.day)))
      ),
      weekNow: weekOf(startedOn, today),
      plan: {
        examDue:
          openingExam(student.opening ?? [], today, sat) ??
          examDue({
            today,
            startedOn,
            taken: sat,
            satDate,
            free: input.free,
            weekday: studyChoice(choice).examDay,
            goal: examGoalOf(guarantee),
          }),
        examForm: nextExam(input.exams.map((x) => x.form)),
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
      plan: { examDue: null, examForm: null, focus: [] },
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
