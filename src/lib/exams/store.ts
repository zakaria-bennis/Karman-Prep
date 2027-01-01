/*
 * Server only. Reads and writes for the full-length exams: the stored forms, each student's sittings and
 * every answer with its time (migration 20261122030000_exams.sql). Service role; every caller has already
 * checked who the student is.
 */
import { keptFor } from "@/lib/cache/kept";
import type { ExamPath } from "@/lib/quiz/signals";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CLASS_BOOKING, hasClassSeat } from "@/lib/plans/class-seat";
import { createAdminClient } from "@/lib/supabase/server";
import { formItemsFrom } from "./form-items";
import { sittingPlanSchema, type FormItems, type ModuleKey, type SittingPlan } from "./plan";
import type { FormItemRow } from "./rebuild";
import { readPrefs } from "@/lib/portal/prefs";
import type { ExamResult } from "./result";
import { validTimeZone, type SessionStart } from "./start-rule";
import type { PickRow } from "./tutor-pick";

/** The exam tables are newer than the generated types. */
const db = () => createAdminClient() as unknown as SupabaseClient;

export type FormRecord = { form: number; level: "standard" | "hard"; items: FormItems };

export async function loadForm(form: number): Promise<FormRecord | null> {
  const [{ data: head, error: headError }, { data: items, error: itemError }] = await Promise.all([
    db().from("exam_forms").select("form, level").eq("form", form).maybeSingle(),
    db()
      .from("exam_form_items")
      .select("form, section, module, position, question_id, trial")
      .eq("form", form)
      .order("position", { ascending: true }),
  ]);
  if (headError || itemError) throw new Error("Exam form could not be loaded");
  if (!head) return null;
  return {
    form: head.form as number,
    level: head.level as "standard" | "hard",
    items: formItemsFrom((items ?? []) as FormItemRow[]),
  };
}

/** When the exam was last built or rebuilt: a start compares it before and after, so a sitting never
 *  starts across a rebuild (service.ts startExam). Null when there is no such exam. */
export async function formBuiltAt(form: number): Promise<string | null> {
  const { data, error } = await db()
    .from("exam_forms")
    .select("built_at")
    .eq("form", form)
    .maybeSingle();
  if (error) throw new Error("Exam form could not be loaded");
  return (data as { built_at: string } | null)?.built_at ?? null;
}

/** How many exams exist (20). */
export async function formNumbers(): Promise<number[]> {
  const { data, error } = await db().from("exam_forms").select("form").order("form");
  if (error) throw new Error("Exams could not be listed");
  return ((data ?? []) as { form: number }[]).map((row) => row.form);
}

export type SittingRecord = {
  id: string;
  studentId: string;
  form: number;
  timeZone: string;
  /** The stored word for how it was started: "window" is an ordinary start, "test-switch" an admin's
   *  or development's, and "pass" a start bought with an Exam pass under the Saturday rule that ended
   *  on 2026-12-19 (old sittings only). */
  openedBy: "window" | "pass" | "test-switch";
  startedAt: string;
  plan: SittingPlan;
  completedAt: string | null;
  result: ExamResult | null;
  coins: number;
};

type SittingRow = {
  id: string;
  student_id: string;
  form: number;
  time_zone: string;
  opened_by: SittingRecord["openedBy"];
  started_at: string;
  plan: unknown;
  completed_at: string | null;
  result: ExamResult | null;
  coins: number;
};

const SITTING_COLUMNS =
  "id, student_id, form, time_zone, opened_by, started_at, plan, completed_at, result, coins";

function toSitting(row: SittingRow): SittingRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    form: row.form,
    timeZone: row.time_zone,
    openedBy: row.opened_by,
    startedAt: row.started_at,
    plan: sittingPlanSchema.parse(row.plan),
    completedAt: row.completed_at,
    result: row.result,
    coins: row.coins,
  };
}

export async function findSitting(studentId: string, form: number): Promise<SittingRecord | null> {
  const { data, error } = await db()
    .from("exam_sittings")
    .select(SITTING_COLUMNS)
    .eq("student_id", studentId)
    .eq("form", form)
    .maybeSingle();
  if (error) throw new Error("Exam could not be loaded");
  return data ? toSitting(data as SittingRow) : null;
}

export async function sittingById(id: string): Promise<SittingRecord | null> {
  const { data, error } = await db()
    .from("exam_sittings")
    .select(SITTING_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Exam could not be loaded");
  return data ? toSitting(data as SittingRow) : null;
}

/** Every sitting of a student, newest first (for the exam list, Progress and coins). */
export async function sittingsOf(studentId: string): Promise<SittingRecord[]> {
  const { data, error } = await db()
    .from("exam_sittings")
    .select(SITTING_COLUMNS)
    .eq("student_id", studentId)
    .order("started_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Exams could not be loaded");
  return ((data ?? []) as SittingRow[]).map(toSitting);
}

/** Starts a sitting and gives it back as saved. */
export async function insertSitting(input: {
  studentId: string;
  form: number;
  timeZone: string;
  /** Started by the admin or development test switch, past the limits. */
  testSwitch: boolean;
  plan: SittingPlan;
}): Promise<SittingRecord> {
  const { data, error } = await db()
    .from("exam_sittings")
    .insert({
      student_id: input.studentId,
      form: input.form,
      time_zone: input.timeZone,
      opened_by: input.testSwitch ? "test-switch" : "window",
      started_at: input.plan.modules[0].startedAt,
      plan: input.plan,
    })
    .select(SITTING_COLUMNS)
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("Exam already started");
    throw new Error("Exam could not be started");
  }
  return toSitting(data as SittingRow);
}

/** Saves a new plan only if nobody saved another since `from` was read. False when someone did. */
export async function savePlan(id: string, from: SittingPlan, to: SittingPlan): Promise<boolean> {
  const next = { ...to, rev: from.rev + 1 };
  const { data, error } = await db()
    .from("exam_sittings")
    .update({ plan: next })
    .eq("id", id)
    .eq("plan->>rev", String(from.rev))
    .select("id");
  if (error) throw new Error("Exam could not be saved");
  return (data ?? []).length === 1;
}

/** Saves the result once: false when another tab saved it first. A placement exam with a total also saves the guarantee's start, in the same
 *  transaction, unless a start is already saved (migration 20261208230000_guarantee_starts.sql). */
export async function completeSitting(id: string, result: ExamResult, coins: number) {
  const { data, error } = await db().rpc("complete_exam_sitting", {
    p_id: id,
    p_result: result,
    p_coins: coins,
    p_completed_at: result.completedAt,
  });
  if (error) throw new Error("Exam result could not be saved");
  return data === true;
}

/** Puts the result of a finished exam right: answers given in time reached Karman after it was scored. */
export async function replaceResult(id: string, result: ExamResult) {
  const { error } = await db()
    .from("exam_sittings")
    .update({ result, coins: result.coins })
    .eq("id", id)
    .not("completed_at", "is", null);
  if (error) throw new Error("Exam result could not be saved");
}

export async function deleteSitting(id: string) {
  const { error } = await db().from("exam_sittings").delete().eq("id", id);
  if (error) throw new Error("Exam could not be reset");
}

export type ResponseRow = {
  module: ModuleKey;
  position: number;
  question_id: string;
  answer: string | null;
  is_correct: boolean | null;
  trial: boolean;
  seconds: number;
  changes: number;
  flagged: boolean;
  /** How it was answered (signals.ts ExamPath). Sent with a save only: grading leaves it as it is. */
  path?: ExamPath | null;
  /** When the student gave this answer: the later one is kept when two devices differ (answers.ts). */
  answered_at?: string | null;
};

export async function readResponses(sittingId: string): Promise<ResponseRow[]> {
  const { data, error } = await db()
    .from("exam_responses")
    .select(
      "module, position, question_id, answer, is_correct, trial, seconds, changes, flagged, answered_at"
    )
    .eq("sitting_id", sittingId)
    .limit(200);
  if (error) throw new Error("Exam answers could not be loaded");
  return (data ?? []) as ResponseRow[];
}

/** Upserts answers (and their times) for one sitting; grading fields included when given. */
export async function writeResponses(sittingId: string, rows: readonly ResponseRow[]) {
  if (!rows.length) return;
  const { error } = await db()
    .from("exam_responses")
    .upsert(
      rows.map((row) => ({ ...row, sitting_id: sittingId, updated_at: new Date().toISOString() })),
      { onConflict: "sitting_id,question_id" }
    );
  if (error) throw new Error("Exam answers could not be saved");
}

/** Marks answers right or wrong and leaves the answers themselves alone. A question without a row gets an empty one. */
export async function writeMarks(sittingId: string, rows: readonly ResponseRow[]) {
  if (!rows.length) return;
  const { error } = await db()
    .from("exam_responses")
    .upsert(
      rows.map(({ module, position, question_id, is_correct, trial }) => ({
        ...{ sitting_id: sittingId, module, position, question_id, is_correct, trial },
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "sitting_id,question_id" }
    );
  if (error) throw new Error("Exam answers could not be saved");
}

export type AnswerSave = { state: "saved" | "late" | "missing"; saved: number };

/**
 * Saves answers while the student works, in one statement that also checks the module is still open
 * (started, not ended, within its time plus grace, in an unfinished sitting the student owns). An
 * answer already graded is never changed, so a save that lands late never touches a score
 * (migration 20261209140000_exam_answers_late_save.sql).
 */
export async function saveOpenAnswers(input: {
  studentId: string;
  sittingId: string;
  module: string;
  rows: readonly ResponseRow[];
  now: Date;
  graceSeconds: number;
}): Promise<AnswerSave> {
  const { data, error } = await db().rpc("save_exam_answers", {
    p_student: input.studentId,
    p_sitting: input.sittingId,
    p_module: input.module,
    p_rows: input.rows.map(
      ({ position, question_id, answer, trial, seconds, changes, flagged, path, answered_at }) => ({
        position,
        question_id,
        answer,
        trial,
        seconds,
        changes,
        flagged,
        path: path ?? null,
        answered_at: answered_at ?? null,
      })
    ),
    p_now: input.now.toISOString(),
    p_grace_seconds: input.graceSeconds,
  });
  if (error || !data) throw new Error("Exam answers could not be saved");
  return data as AnswerSave;
}

/**
 * The open exam choices a tutor made for a student (tutor-pick.ts). A read that fails is no choice:
 * the student keeps the usual order rather than being stopped.
 */
export async function openPicks(userId: string | null): Promise<PickRow[]> {
  if (!userId) return [];
  const { data, error } = await db()
    .from("tutor_homework")
    .select("exam_form, created_at")
    .eq("student_user_id", userId)
    .eq("status", "assigned")
    .not("exam_form", "is", null)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("[exams] tutor choice not read:", error.code ?? error.message);
    return [];
  }
  return (data ?? []) as PickRow[];
}

/** Marks a tutor's choice of this exam done, once the student finishes it. Returns how many rows. */
export async function completePicks(userId: string | null, form: number, at: Date) {
  if (!userId) return 0;
  const { data, error } = await db()
    .from("tutor_homework")
    .update({
      status: "completed",
      completed_at: at.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("student_user_id", userId)
    .eq("status", "assigned")
    .eq("exam_form", form)
    .select("id");
  if (error) {
    console.error("[exams] tutor choice not marked done:", error.code ?? error.message);
    return 0;
  }
  return (data ?? []).length;
}

export type StudentFacts = {
  /** The student's row id (classes and sessions are kept under it); null with no row yet. */
  userId: string | null;
  timeZone: string | null;
  /** Extra time as the student set it in Settings, My SAT: 1, 1.5 or 2. An exam keeps what it was started with. */
  accommodation: number;
};

export async function studentFacts(clerkId: string): Promise<StudentFacts> {
  const { data: user } = await db()
    .from("users")
    .select("id, time_zone, student_settings(prefs)")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const row = user as {
    id?: string;
    time_zone?: string | null;
    /** One row for one account: an object, or a one-row list. */
    student_settings?: { prefs?: unknown } | { prefs?: unknown }[] | null;
  } | null;
  const kept = row?.student_settings;
  const prefs = readPrefs((Array.isArray(kept) ? kept[0] : kept)?.prefs);
  return {
    userId: row?.id ?? null,
    timeZone: validTimeZone(row?.time_zone ?? null),
    accommodation: prefs.extraTime ?? 1,
  };
}

/** Whether the student's live class is open to them (class-seat.ts). One that cannot be read counts as open,
 *  so a class day is never let through on a guess. */
async function classOpen(userId: string): Promise<boolean> {
  try {
    const { data } = await db().from("users").select("clerk_id").eq("id", userId).maybeSingle();
    const clerkId = (data as { clerk_id?: string } | null)?.clerk_id;
    return !clerkId || (await hasClassSeat(clerkId));
  } catch (error) {
    console.error("[exams] class seat not read:", error);
    return true;
  }
}

/**
 * A student's live classes (their cohorts' `sessions`, while that class is open to them) and tutoring sessions (`bookings`) that begin
 * between two moments, canceled ones left out: a full-length exam is not started on such a day
 * (start-rule.ts). A read that fails throws, so a start is never let through on a guess.
 */
export async function sessionStarts(userId: string, from: Date, to: Date): Promise<SessionStart[]> {
  const range = [from.toISOString(), to.toISOString()] as const;
  const [bookings, memberships] = await Promise.all([
    db()
      .from("bookings")
      .select("scheduled_start, plan_tier")
      .eq("student_id", userId)
      .neq("status", "cancelled")
      .gte("scheduled_start", range[0])
      .lt("scheduled_start", range[1])
      .limit(100),
    db().from("cohort_members").select("cohort_id").eq("user_id", userId).is("left_at", null),
  ]);
  if (bookings.error || memberships.error) throw new Error("Sessions could not be loaded");
  const cohortIds = ((memberships.data ?? []) as { cohort_id: string }[]).map((m) => m.cohort_id);
  const classes = cohortIds.length
    ? await db()
        .from("sessions")
        .select("scheduled_start")
        .in("cohort_id", cohortIds)
        .neq("status", "cancelled")
        .gte("scheduled_start", range[0])
        .lt("scheduled_start", range[1])
        .limit(100)
    : { data: [], error: null };
  if (classes.error) throw new Error("Classes could not be loaded");
  type Row = { scheduled_start: string };
  const booked = (bookings.data ?? []) as (Row & { plan_tier: string | null })[];
  const ofClass = (b: (typeof booked)[number]) => b.plan_tier === CLASS_BOOKING;
  const open = !(classes.data?.length || booked.some(ofClass)) || (await classOpen(userId));
  return [
    ...(open ? ((classes.data ?? []) as Row[]) : []).map((r) => ({
      at: r.scheduled_start,
      kind: "class" as const,
    })),
    ...booked
      .filter((b) => open || !ofClass(b))
      .map((r) => ({
        at: r.scheduled_start,
        kind: "session" as const,
      })),
  ];
}

/** Stores the student's own time zone the first time it is known; later changes go through Settings. */
export async function storeTimeZone(clerkId: string, zone: string): Promise<string | null> {
  const safe = validTimeZone(zone);
  if (!safe) return null;
  const { error } = await db()
    .from("users")
    .update({ time_zone: safe })
    .eq("clerk_id", clerkId)
    .is("time_zone", null);
  if (error) throw new Error("Time zone could not be saved");
  return safe;
}

/** The older full-length tests, taken as quiz runs, which feed the predicted score too. */
export async function olderFullTests(clerkId: string) {
  const { data } = await db()
    .from("quiz_runs")
    .select("kind, completed_at, result")
    .eq("student_id", clerkId)
    .eq("kind", "full-test")
    .not("completed_at", "is", null)
    .limit(200);
  return (data ?? []) as {
    kind: string;
    completed_at: string;
    result: { predicted?: { total: number; reading: number; math: number } } | null;
  }[];
}

/** Each question's skill among the skills (question_skills72, written by the Bank stream). */
export async function skill72Tags(ids: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db()
      .from("question_skills72")
      .select("question_id, skill_id")
      .in("question_id", ids.slice(i, i + 200));
    if (error) continue;
    for (const row of (data ?? []) as { question_id: string; skill_id: string }[])
      out.set(row.question_id, row.skill_id);
  }
  return out;
}

type PaceNorm = { skill_id: string; band: string; median_seconds: number };
async function readPaceNorms(): Promise<PaceNorm[]> {
  const { data, error } = await db()
    .from("exam_pace_norms")
    .select("skill_id, band, median_seconds")
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as PaceNorm[];
}
const normsOf = (rows: readonly PaceNorm[]) =>
  new Map(rows.map((r) => [`${r.skill_id}|${r.band}`, r.median_seconds]));

/** Learned expected times by `${skillId}|${band}` (exam_pace_norms); empty until enough answers. */
export const paceNorms = (): Promise<Map<string, number>> =>
  readPaceNorms().then(normsOf, () => new Map());

/** The same, at most ten minutes old: for a page that only tells a slow answer from a usual one. */
export const keptPaceNorms = (): Promise<Map<string, number>> =>
  keptFor(10 * 60_000, "exam-pace-norms", readPaceNorms).then(normsOf, () => new Map());
