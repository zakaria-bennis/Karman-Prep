import "server-only";
/*
 * Loads one day of a child's work for the parent's daily report. The pure builder and the plan
 * rule live in ./daily-report-build.ts; this file only reads rows. Callers must have checked the
 * parent's link to the child (requireChild). Question ids are read only to place an answer in its
 * sub-skill, the same as the Week page; none leave this module.
 *
 * Sources:
 *   answers   catalog_practice_sessions + catalog_practice_responses, and quiz_run_responses
 *             (Daily 10, practice sets, Domain quizzes), via src/lib/student/skill-levels-server;
 *             the day's time trials, level check, exams and challenge, via ./day-answers
 *   early     school_assignments (listSchoolHomeworkForStudent) and tutor_homework
 *   note      parent_session_notes, what the tutor wrote for the family. Never tutor_notes, which can
 *             hold a tutor's own
 *   zone      the student's own day (own-day.ts) for a day that is asked for, as the calendar it opens from;
 *             users.time_zone of the parent for the daily email
 *   plan      getPlan (subscriptions.plan_id + plan_grants), then subscriptions.tier
 */
import { getPlan } from "@/lib/plans";
import { proFromTutor } from "@/lib/plans/plan-data";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { listSchoolHomeworkForStudent } from "@/lib/school/homework";
import { loadRunAnswers, loadSkillAnswers } from "@/lib/student/skill-levels-server";
import { dayZoneOf } from "@/lib/student/own-day";
import { activeSeconds } from "@/lib/student/progress";
import { dayAnswers } from "./day-answers";
import {
  buildDailyReport,
  hasDailyReport,
  resolveReportDay,
  type DailyReport,
  type ReportHomeworkRow,
  type ReportNoteRow,
} from "./daily-report-build";
import type { Child } from "./server";

export * from "./daily-report-build";

type One<T> = T | T[] | null;
const pick = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export async function parentTimeZone(
  supabase: UntypedAdmin,
  userId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("users")
    .select("time_zone")
    .eq("id", userId)
    .maybeSingle();
  if (error) return null;
  return ((data as { time_zone: string | null } | null)?.time_zone ?? null) || null;
}

async function tutorHomework(supabase: UntypedAdmin, studentUserId: string) {
  const { data, error } = await supabase
    .from("tutor_homework")
    .select("title, due_on, completed_at")
    .eq("student_user_id", studentUserId)
    .neq("status", "cancelled");
  if (error) throw error;
  return ((data ?? []) as { title: string; due_on: string; completed_at: string | null }[]).map(
    (h): ReportHomeworkRow => ({ title: h.title, dueOn: h.due_on, completedAt: h.completed_at })
  );
}

async function familyNotes(
  supabase: UntypedAdmin,
  studentUserId: string
): Promise<ReportNoteRow[]> {
  const { data, error } = await supabase
    .from("parent_session_notes")
    .select("body, created_at, tutor:users!parent_session_notes_tutor_user_id_fkey (first_name)")
    .eq("student_user_id", studentUserId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return (
    (data ?? []) as {
      body: string | null;
      created_at: string;
      tutor: One<{ first_name: string | null }>;
    }[]
  ).map((n) => ({
    body: n.body ?? "",
    from: pick(n.tutor)?.first_name ?? null,
    at: n.created_at,
  }));
}

/** Whether this child's plan includes the daily report. Unreadable plans count as not. */
export async function childHasDailyReport(child: Child): Promise<boolean> {
  const supabase = untypedAdmin();
  const [plan, legacy] = await Promise.all([
    getPlan(child.clerkId).catch((error: unknown) => {
      console.error("[parent] plan could not be read for the daily report", error);
      return null;
    }),
    // a family can hold more than one row (an ended plan, then a new one): the shared pick rule
    supabase
      .from("subscriptions")
      .select("tier, status")
      .eq("user_id", child.clerkId)
      .order("created_at", { ascending: false })
      .then(({ data }) =>
        pickSubscription((data ?? []) as { tier: string | null; status: string | null }[])
      ),
  ]);
  return hasDailyReport(plan?.planIds ?? [], legacy, proFromTutor(plan));
}

export interface DailyReportPage {
  report: DailyReport;
  today: string;
}

/** One day's report for `child`, in the parent's time zone (`parentUserId` is users.id). */
export async function loadDailyReport(
  parentUserId: string,
  child: Child,
  requestedDay: string | null | undefined,
  now: Date = new Date()
): Promise<DailyReportPage> {
  const supabase = untypedAdmin();
  // a day opened from the calendar is the student's, as the calendar counts it. The daily email names no day: it is
  // about the parent's own, or a parent far away would read "hasn't practiced" of a day that has only begun
  const zone = requestedDay
    ? await dayZoneOf(child.clerkId)
    : await parentTimeZone(supabase, parentUserId);
  const { day, today, timeZone } = resolveReportDay(requestedDay, zone, now);
  const [practice, runs, others, school, tutorItems, notes] = await Promise.all([
    loadSkillAnswers(child.clerkId),
    loadRunAnswers(child.clerkId),
    dayAnswers(supabase, child.clerkId, day),
    listSchoolHomeworkForStudent({ userId: child.id, clerkId: child.clerkId }, supabase),
    tutorHomework(supabase, child.id),
    familyNotes(supabase, child.id),
  ]);
  const report = buildDailyReport(
    {
      answers: [
        ...[...practice, ...runs].map((a) => ({
          skillId: a.skillId,
          subSkillId: a.subSkillId,
          correct: a.correct,
          at: typeof a.at === "number" ? new Date(a.at).toISOString() : String(a.at),
          // a long pause counts as the student's own pages count it, so the two agree
          seconds: activeSeconds(a.seconds),
        })),
        ...others,
      ],
      homework: [
        ...school.map((h) => ({ title: h.title, dueOn: h.dueOn, completedAt: h.completedAt })),
        ...tutorItems,
      ],
      notes,
    },
    { day, timeZone, now }
  );
  return { report, today };
}
