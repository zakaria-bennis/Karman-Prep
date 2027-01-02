import "server-only";
/*
 * The parent portal's data: a bigger-picture, less detailed version of the student's view
 * (founder, 2026-11-07). Parents see counts, time, sessions, skills by level and one
 * predicted score. They never see which questions their child got wrong: nothing here reads
 * question ids, question text or answers.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAttendance } from "@/lib/attendance/read";
import { recordingViews } from "@/lib/recordings/read";
import type { RecordingView } from "@/lib/recordings/rules";
import type { Times } from "@/lib/attendance/rules";
import { notFound, redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { readAccount } from "@/lib/auth/account-read";
import { dayKeyIn, safeTimeZone } from "@/lib/daily-ten/day";
import { addDayKey } from "@/lib/dates/calendar-days";
import { getPlan, type PlanId } from "@/lib/plans";
import { CLASS_BOOKING, hasClassSeat } from "@/lib/plans/class-seat";
import { pickStripeCustomer } from "@/lib/billing/subscription-pick";
import { buildProgressGlance, type ProgressGlance } from "@/lib/progress-glance/levels";
import { loadPracticeActivity } from "@/lib/progress-glance/server";
import { listSchoolHomeworkForStudent } from "@/lib/school/homework";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { madeUp, workshopsJoined } from "@/lib/guarantee/make-up";
import { withClassAttendance } from "./promise";

export interface Child {
  id: string;
  clerkId: string;
  firstName: string;
  name: string;
  /** Where the student is, when it is known: "late" is decided by their own day. */
  timeZone?: string | null;
}

export interface ParentContext {
  viewer: { userId: string; clerkId: string; firstName: string | null; email: string | null };
  isAdmin: boolean;
  /** An admin looking through this parent's eyes (admin "view as"): the portal shows, never changes. */
  viewingAs: boolean;
  children: Child[];
}

type Admin = UntypedAdmin;

type ChildRow = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

/** `typed`: what this parent called them on the invite, for a student who gave no name of their own yet. */
function childFrom(u: ChildRow, typed?: string): Child {
  const own = [u.first_name, u.last_name].filter(Boolean).join(" ");
  const name = own || typed || u.email || "Your student";
  return { id: u.id, clerkId: u.clerk_id, firstName: u.first_name || name.split(" ")[0], name };
}

/** The names a parent typed on the invites these students accepted. Only for their own eyes. */
async function typedNames(
  db: Admin,
  parentId: string,
  students: readonly string[]
): Promise<Map<string, string>> {
  if (!students.length) return new Map();
  const { data, error } = await db
    .from("student_invites")
    .select("accepted_by_user_id, student_label")
    .eq("parent_user_id", parentId)
    .in("accepted_by_user_id", students)
    .not("student_label", "is", null)
    .order("created_at");
  // without it the email is shown, as before
  if (error) console.error("[parent] the typed names could not be read", error.message);
  const rows = (data ?? []) as { accepted_by_user_id: string; student_label: string }[];
  return new Map(rows.map((r) => [r.accepted_by_user_id, r.student_label]));
}

export async function requireParentContext(): Promise<ParentContext> {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) redirect("/auth/sign-in");
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  const role = await resolveEffectiveRole(clerkId);
  if (role !== "parent" && role !== "admin") redirect("/dashboard/student");
  const supabase = untypedAdmin();
  // a read that fails twice throws (the error screen), never "no account" (sent to the student portal)
  const me = await readAccount<{
    id: string;
    clerk_id: string;
    first_name: string | null;
    email: string | null;
  }>(() =>
    supabase
      .from("users")
      .select("id, clerk_id, first_name, email")
      .eq("clerk_id", clerkId)
      .maybeSingle()
  );
  if (!me) redirect("/dashboard/student");
  const { data: links, error } = await supabase
    .from("parent_student_links")
    .select(
      "created_at, student:users!parent_student_links_student_user_id_fkey (id, clerk_id, first_name, last_name, email)"
    )
    .eq("parent_user_id", me.id)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const students = ((links ?? []) as { student: ChildRow | ChildRow[] | null }[]).flatMap(
    (l) => l.student ?? []
  );
  const typed = await typedNames(
    supabase,
    me.id,
    students.filter((s) => !s.first_name?.trim()).map((s) => s.id)
  );
  const children = students.map((s) => childFrom(s, typed.get(s.id)));
  return {
    viewer: {
      userId: me.id as string,
      clerkId: me.clerk_id as string,
      firstName: (me.first_name as string | null) ?? null,
      email: (me.email as string | null) ?? null,
    },
    isAdmin: role === "admin",
    viewingAs: isImpersonating,
    children,
  };
}

/** The linked child, or a 404 (admins may open any student for support). */
export async function requireChild(ctx: ParentContext, studentId: string): Promise<Child> {
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) notFound();
  const linked = ctx.children.find((c) => c.id === studentId);
  if (linked) return linked;
  if (!ctx.isAdmin) notFound();
  const { data } = await untypedAdmin()
    .from("users")
    .select("id, clerk_id, first_name, last_name, email")
    .eq("id", studentId)
    .eq("role", "student")
    .maybeSingle();
  if (!data) notFound();
  return childFrom(data as ChildRow);
}

export interface HomeworkGlance {
  done: number;
  late: number;
  dueThisWeek: number;
  /** Titles and due dates only, soonest first. */
  open: { title: string; dueOn: string; late: boolean }[];
}

export interface SessionGlance {
  id: string;
  kind: "1:1" | "Cohort class";
  startsAt: string;
  with: string | null;
  status: string;
  /** A missed class that a workshop made up: it counts as attended for the guarantee. */
  madeUp?: boolean;
  /** Who was there and when, by Zoom (a 1:1 session that is over). */
  came?: Times;
  /** A 1:1 session's recording; a class's is never shown (lib/recordings). */
  recording?: RecordingView;
  endsAt: string;
}

export interface ChildWeek {
  homework: HomeworkGlance;
  minutesThisWeek: number;
  upcoming: SessionGlance[];
  past: SessionGlance[];
  glance: ProgressGlance;
  tutorNote: { body: string; from: string | null; at: string } | null;
  plan: ChildPlan;
}

export interface ChildPlan {
  /** The child's plan as the student portal reads it (getPlan); null when it could not be read. */
  id: PlanId | null;
  /** Stripe's status, for a renewing plan only; a one-time purchase or a granted plan has none. */
  status: string | null;
  /** The Stripe customer the billing portal opens for; null when there is none (a Cohort seat). */
  customerId: string | null;
}

/** The plan comes from getPlan (subscriptions.plan_id and plan_grants), never the retired `tier`. */
async function childPlan(supabase: Admin, child: Child): Promise<ChildPlan> {
  const [resolved, subs] = await Promise.all([
    getPlan(child.clerkId).catch((error: unknown) => {
      console.error("[parent] plan could not be read", error);
      return null;
    }),
    supabase
      .from("subscriptions")
      .select("status, stripe_customer_id, stripe_subscription_id")
      .eq("user_id", child.clerkId)
      .order("created_at", { ascending: false }),
  ]);
  const rows = (subs.data ?? []) as {
    status: string | null;
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
  }[];
  const source = resolved?.sources.find((s) => s.planId === resolved.planId);
  return {
    id: resolved?.planId ?? null,
    status:
      source?.kind === "subscription"
        ? (rows.find((r) => r.stripe_subscription_id === source.id)?.status ?? null)
        : null,
    customerId: pickStripeCustomer(rows),
  };
}

const WEEK_MS = 7 * 86_400_000;

async function tutorHomework(supabase: Admin, studentUserId: string) {
  // The tutor-affiliate session's table (claude/overnight-tutor-9d4a20). Read only, and
  // skipped quietly where its migration is not applied yet.
  const { data, error } = await supabase
    .from("tutor_homework")
    .select("title, due_on, status")
    .eq("student_user_id", studentUserId)
    .neq("status", "cancelled");
  if (error) return [];
  return (data ?? []) as { title: string; due_on: string; status: string }[];
}

/** Late once the due day is over where the student is (Central when their zone is not known). */
export function homeworkGlance(
  items: { title: string; dueOn: string; done: boolean }[],
  now: Date,
  timeZone: string | null | undefined
): HomeworkGlance {
  const today = dayKeyIn(now, safeTimeZone(timeZone));
  const weekEnd = addDayKey(today, 7);
  const open = items
    .filter((i) => !i.done)
    .map((i) => ({ title: i.title, dueOn: i.dueOn, late: i.dueOn < today }))
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  return {
    done: items.filter((i) => i.done).length,
    late: open.filter((i) => i.late).length,
    dueThisWeek: open.filter((i) => !i.late && i.dueOn <= weekEnd).length,
    open,
  };
}

/** When a session ends: its stored end, else its length, else an hour after it starts. */
function sessionEnd(start: string, end: string | null, minutes: number | null): string {
  if (end) return new Date(end).toISOString();
  return new Date(Date.parse(start) + (minutes ?? 60) * 60_000).toISOString();
}

/** The tutor's present or absent mark for each of this student's cohort classes. */
const attendanceOf = (supabase: Admin, studentUserId: string) =>
  supabase
    .from("class_attendance")
    .select("session_id, present")
    .eq("student_user_id", studentUserId)
    .limit(500);

/** Every session and class of the child. A class they were absent from is theirs as missed ("no_show"),
 *  whatever the class's own status, so Schedule, the guarantee and the missed-class alert all agree.
 *  No way to join is read: only students join on Zoom (founder, 2026-12-31), so a parent is sent no link. */
export async function sessionsFor(supabase: Admin, child: Child, now: Date) {
  // a failed read throws: "Nothing booked" over a session tonight would be a lie
  const read = <T>(r: { data: T; error: unknown }): T => {
    if (r.error) throw r.error;
    return r.data;
  };
  const [every, members, seat] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, tutor_id, plan_tier, scheduled_start, scheduled_end, duration_minutes, status, credit_forfeited, tutor:users!bookings_tutor_id_fkey (first_name)"
      )
      .eq("student_id", child.id)
      .order("scheduled_start", { ascending: true })
      .then(read),
    supabase
      .from("cohort_members")
      .select("cohort_id, joined_at, left_at")
      .eq("user_id", child.id)
      .then(read),
    hasClassSeat(child.clerkId),
  ]);
  const bookings = ((every ?? []) as { plan_tier: string }[]).filter(
    (b) => seat || b.plan_tier !== CLASS_BOOKING
  );
  type One<T> = T | T[] | null;
  const pick = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  type Mine = {
    id: string;
    tutor_id: string | null;
    scheduled_start: string;
    scheduled_end: string | null;
    duration_minutes: number | null;
    status: string;
    credit_forfeited: boolean | null;
    tutor: One<{ first_name: string | null }>;
  };
  const seen = await withAttendance(
    supabase as unknown as SupabaseClient,
    bookings as unknown as (Mine & { scheduled_end: string })[],
    now.getTime()
  );
  const recordings = await recordingViews(
    supabase as unknown as SupabaseClient,
    seen,
    now.getTime()
  );
  const all: SessionGlance[] = seen.map((b: Mine & { came?: Times }) => ({
    id: b.id,
    came: b.came,
    kind: "1:1",
    startsAt: b.scheduled_start,
    with: pick(b.tutor)?.first_name ?? null,
    status: b.status,
    recording: recordings.get(b.id),
    endsAt: sessionEnd(b.scheduled_start, b.scheduled_end, b.duration_minutes),
  }));
  // every class the child has been in: after a change of class, what they missed in the one before is still theirs
  type Membership = { cohort_id: string; joined_at: string; left_at: string | null };
  const been = new Map(((members ?? []) as Membership[]).map((m) => [m.cohort_id, m]));
  if (seat && been.size) {
    type ClassRow = {
      id: string;
      cohort_id: string;
      tutor_id: string | null;
      scheduled_start: string;
      scheduled_end: string | null;
      duration_minutes: number | null;
      status: string | null;
      tutor: One<{ first_name: string | null }>;
    };
    const classes = await supabase
      .from("sessions")
      .select(
        "id, cohort_id, tutor_id, scheduled_start, scheduled_end, duration_minutes, status, tutor:users!sessions_tutor_id_fkey (first_name)"
      )
      .in("cohort_id", [...been.keys()])
      .order("scheduled_start", { ascending: true })
      .then(read);
    const [marks, workshops] = await Promise.all([
      attendanceOf(supabase, child.id).then(read),
      workshopsJoined(supabase, [child.id]),
    ]);
    const marked = new Set(((marks ?? []) as { session_id: string }[]).map((m) => m.session_id));
    // theirs: held while they were in the class, or marked for them (placed again in a class they left, only the
    // later day is kept). A class held before they joined was never theirs to miss or to attend (2027-01-01)
    const theirs = (c: ClassRow) => {
      const { joined_at, left_at } = been.get(c.cohort_id)!;
      const starts = Date.parse(c.scheduled_start);
      const ends = Date.parse(sessionEnd(c.scheduled_start, c.scheduled_end, c.duration_minutes));
      return (
        marked.has(c.id) ||
        (ends > Date.parse(joined_at) && (!left_at || starts < Date.parse(left_at)))
      );
    };
    const mine = withClassAttendance(
      ((classes ?? []) as ClassRow[])
        .filter(theirs)
        .map((c) => ({ ...c, status: c.status ?? "scheduled" })),
      (marks ?? []) as { session_id: string; present: boolean }[]
    );
    const made = madeUp(
      mine.filter((s) => s.status === "no_show").map((s) => s.scheduled_start),
      workshops.get(child.id) ?? []
    );
    for (const s of mine) {
      all.push({
        id: s.id,
        kind: "Cohort class",
        startsAt: s.scheduled_start,
        with: pick(s.tutor)?.first_name ?? null,
        status: s.status,
        ...(s.status === "no_show" && made.has(s.scheduled_start) ? { madeUp: true } : {}),
        endsAt: sessionEnd(s.scheduled_start, s.scheduled_end, s.duration_minutes),
      });
    }
  }
  // A session stays in "coming up" until it ends, so it shows while it runs.
  const nowIso = now.toISOString();
  const live = all.filter((s) => s.status !== "cancelled");
  const used = new Set(seen.flatMap((b: Mine) => (b.credit_forfeited ? [b.id] : [])));
  return {
    /** Canceled too late to keep its hour: shown, or the hours go down with no reason in sight. */
    lost: all.filter((s) => s.status === "cancelled" && used.has(s.id)),
    upcoming: live
      .filter((s) => s.endsAt >= nowIso)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    past: live
      .filter((s) => s.endsAt < nowIso)
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
  };
}

export async function loadChildWeek(child: Child, now: Date = new Date()): Promise<ChildWeek> {
  const supabase = untypedAdmin();
  const since = new Date(now.getTime() - WEEK_MS);
  const [activity, school, tutorItems, sessions, note, plan] = await Promise.all([
    loadPracticeActivity([child.clerkId], since, supabase),
    listSchoolHomeworkForStudent({ userId: child.id, clerkId: child.clerkId }, supabase),
    tutorHomework(supabase, child.id),
    sessionsFor(supabase, child, now),
    supabase
      .from("tutor_notes")
      .select("body, created_at, tutor:users!tutor_notes_tutor_user_id_fkey (first_name)")
      .eq("student_user_id", child.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    childPlan(supabase, child),
  ]);
  const act = activity.get(child.clerkId);
  const homework = homeworkGlance(
    [
      ...school.map((h) => ({ title: h.title, dueOn: h.dueOn, done: h.status === "completed" })),
      ...tutorItems.map((h) => ({
        title: h.title,
        dueOn: h.due_on,
        done: h.status === "completed",
      })),
    ],
    now,
    child.timeZone
  );
  const noteRow = note.data as {
    body: string;
    created_at: string;
    tutor: { first_name: string | null } | { first_name: string | null }[] | null;
  } | null;
  const noteTutor = noteRow
    ? Array.isArray(noteRow.tutor)
      ? noteRow.tutor[0]
      : noteRow.tutor
    : null;
  return {
    homework,
    minutesThisWeek: Math.round((act?.secondsSince ?? 0) / 60),
    upcoming: sessions.upcoming,
    past: sessions.past,
    glance: buildProgressGlance(act?.answers ?? [], now, act?.stored),
    tutorNote: noteRow
      ? { body: noteRow.body, from: noteTutor?.first_name ?? null, at: noteRow.created_at }
      : null,
    plan,
  };
}
