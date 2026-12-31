// Everything the tutor portal shows on its first screen, read on the server for the signed-in tutor:
// their students with a glance at each, their sessions and classes around today, open flags, pay
// (Karman tutors) or seats (affiliate tutors). One student's full page is read by student.ts.
import { familiesOf } from "@/lib/tutor-parent/server";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAttendance } from "@/lib/attendance/read";
import { recordingViews } from "@/lib/recordings/read";
import { asksOf } from "@/lib/bookings/move-asks";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchTutorScope } from "@/lib/supabase/queries/tutor";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { tutorGraceEndsAt, tutorPlanEndsAt } from "@/lib/tutor-affiliate/rules";
import { getAffiliateOverview } from "@/lib/tutor-affiliate/service";
import { chatMarksOf } from "./chat-marks";
import { dateAsks } from "@/lib/student/keep-pro-open";
import { tutorCalendar } from "@/lib/tutor-calendar/connection";
import { classesMissed } from "@/lib/guarantee/make-up";
import { closedAmong } from "@/lib/chat/refunded";
import { awayOf } from "./away";
import { tourState } from "./tour-state";
import { ownSessions } from "./own-sessions";
import { personalZoomLinks } from "./zoom-links";
import type { TutorCaller } from "./access";
import { finishedAt } from "./homework-done";
import { finishedSat, hasHomework } from "./homework-list";
import { offNow } from "./homework-off";
import { again, allPages, chunks, dayIn, needed } from "./paged";
import { payNeedsApproval } from "@/lib/tutor-pay/setting";
import { payRows, type PaidSession } from "./pay";
import { olderTests } from "@/lib/portal/exam-scores";
import { predictionsOf, type FinishedSitting } from "./predictions";
import { slipOf } from "./rules";
import { setupOf } from "./setup-of";
import type {
  FlaggedQuestion,
  ProAsk,
  RosterStudent,
  TutorClass,
  TutorData,
  TutorSession,
  UnreadChat,
} from "./types";

const DAY = 86_400_000;
type Db = SupabaseClient;
const db = () => createAdminClient() as unknown as Db;

/** A read the page can do without: a failed one counts as empty. The students, classes and sessions
 *  are `needed` (paged.ts), so the page says it didn't load. */
async function rows<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !data ? [] : (data as T[]);
  } catch {
    return [];
  }
}

export type Person = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  sat_test_date: string | null;
  created_at: string | null;
  time_zone: string | null;
};

const nameOf = (p: Pick<Person, "first_name" | "last_name" | "email">) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email?.split("@")[0] || "Student";

/** The glance at each student: practice this week, last seen, predicted score, homework, flags. */
export async function glance(
  people: Person[],
  trackOf: (p: Person) => Pick<RosterStudent, "track" | "cohortId" | "joinedAt">,
  nowMs: number,
  absences: Map<string, number>,
  nextAt: Map<string, string>,
  /** The tutor's, for a student whose own is not known. */
  zone = "America/Chicago",
  away: ReadonlyMap<string, string> = new Map(),
  /** By Clerk id: no homework is set for them (homework-off.ts). */
  off: ReadonlySet<string> = new Set()
): Promise<RosterStudent[]> {
  if (people.length === 0) return [];
  const d = db();
  const clerkIds = people.map((p) => p.clerk_id);
  const userIds = people.map((p) => p.id);
  const since60 = new Date(nowMs - 60 * DAY).toISOString();
  const since7 = new Date(nowMs - 7 * DAY).toISOString();
  // each list is read a page at a time: one read stops at 1,000 rows (./paged.ts)
  const [runs, sittings, homework, flags, older] = await Promise.all([
    allPages<{
      id: string;
      student_id: string;
      kind: string;
      scope: string | null;
      started_at: string;
      completed_at: string | null;
    }>((from, to) =>
      d
        .from("quiz_runs")
        .select("id, student_id, kind, scope, started_at, completed_at")
        .in("student_id", clerkIds)
        .gte("started_at", since60)
        .order("id")
        .range(from, to)
    ),
    allPages<FinishedSitting>((from, to) =>
      d
        .from("exam_sittings")
        .select("id, student_id, form, completed_at, result")
        .in("student_id", clerkIds)
        .not("completed_at", "is", null)
        .order("id")
        .range(from, to)
    ),
    allPages<{
      student_user_id: string;
      status: string;
      due_on: string | null;
      kind: string;
      target_id: string | null;
      created_at: string;
    }>((from, to) =>
      d
        .from("tutor_homework")
        .select("student_user_id, status, due_on, kind, target_id, created_at")
        .in("student_user_id", userIds)
        .neq("status", "cancelled")
        .order("created_at")
        .range(from, to)
    ),
    allPages<{ student_id: string }>((from, to) =>
      d
        .from("flagged_questions")
        .select("student_id")
        .in("student_id", clerkIds)
        .eq("resolved", false)
        .neq("node_id", "problem-report")
        .order("student_id")
        .range(from, to)
    ),
    olderTests(d, clerkIds),
  ]);
  const runOwner = new Map(runs.map((r) => [r.id, r.student_id]));
  // this week's answers only: a busy roster's sixty days are tens of thousands of rows
  const answers = (
    await Promise.all(
      chunks([...runOwner.keys()]).map((ids) =>
        allPages<{ run_id: string; answered_at: string }>((from, to) =>
          d
            .from("quiz_run_responses")
            .select("run_id, answered_at")
            .in("run_id", ids)
            .gte("answered_at", since7)
            // a question the clock ran out on is kept as a blank row: not an answer
            .neq("student_answer", "")
            .order("answered_at")
            .order("id")
            .range(from, to)
        )
      )
    )
  ).flat();
  const week = new Map<string, number>();
  const last = new Map<string, string>();
  for (const a of answers) {
    const who = runOwner.get(a.run_id);
    if (!who) continue;
    week.set(who, (week.get(who) ?? 0) + 1);
    if (a.answered_at > (last.get(who) ?? "")) last.set(who, a.answered_at);
  }
  // nothing answered this week: the last practice they opened or finished
  for (const r of runs) {
    const at = r.completed_at ?? r.started_at;
    if (at > (last.get(r.student_id) ?? "")) last.set(r.student_id, at);
  }
  const predicted = predictionsOf(people, older, sittings, nowMs);
  for (const s of sittings) {
    if (s.completed_at > (last.get(s.student_id) ?? "")) last.set(s.student_id, s.completed_at);
  }
  // a day is over by the student's own clock
  const zoneOf = new Map(people.map((p) => [p.id, p.time_zone || zone]));
  const clerkOf = new Map(people.map((p) => [p.id, p.clerk_id]));
  const hw = new Map<string, { dueOn: string | null; done: boolean }[]>();
  for (const h of homework) {
    const mine = runs.filter((r) => r.student_id === clerkOf.get(h.student_user_id));
    const done = h.status === "completed" || !!finishedAt(h, mine);
    hw.set(h.student_user_id, [...(hw.get(h.student_user_id) ?? []), { dueOn: h.due_on, done }]);
  }
  const flagCount = new Map<string, number>();
  for (const f of flags) flagCount.set(f.student_id, (flagCount.get(f.student_id) ?? 0) + 1);

  return people
    .map((p): RosterStudent => {
      const { track, cohortId, joinedAt } = trackOf(p);
      const mine = zoneOf.get(p.id)!;
      const today = dayIn(mine, nowMs);
      const set = hw.get(p.id) ?? [];
      const open = set.filter((h) => !h.done);
      const late = open.flatMap((h) => (h.dueOn !== null && h.dueOn < today ? [h.dueOn] : []));
      const lastActive = last.get(p.clerk_id) ?? null;
      const next = nextAt.get(p.id) ?? null;
      const awayUntil = away.get(p.id) ?? null;
      return {
        id: p.id,
        clerkId: p.clerk_id,
        name: nameOf(p),
        first: p.first_name?.trim() || nameOf(p).split(" ")[0],
        track,
        cohortId,
        joinedAt,
        predicted: predicted.get(p.clerk_id) ?? null,
        week: week.get(p.clerk_id) ?? 0,
        lastActive,
        flags: flagCount.get(p.clerk_id) ?? 0,
        homeworkOpen: open.length,
        homeworkLate: late.length,
        homework:
          off.has(p.clerk_id) ||
          (awayUntil !== null && awayUntil > today) ||
          finishedSat({ testDate: p.sat_test_date, nextAt: next, lastActive }, mine, nowMs)
            ? "off"
            : hasHomework(set, today)
              ? "has"
              : "none",
        ...slipOf(
          {
            track,
            lastActive,
            joinedAt: p.created_at,
            late,
            absences: absences.get(p.id) ?? 0,
            awayUntil,
          },
          nowMs,
          today
        ),
        nextAt: next,
        testDate: p.sat_test_date,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** These people. Throws when they cannot be read. */
export const people = (ids: string[], by: "id" | "clerk_id") =>
  ids.length === 0
    ? Promise.resolve([] as Person[])
    : needed<Person>(() =>
        db()
          .from("users")
          .select(
            "id, clerk_id, first_name, last_name, email, sat_test_date, created_at, time_zone"
          )
          .in(by, ids)
      );

/** Who was marked at these classes: every mark, however many students and weeks there are. Throws when a
 *  part cannot be read: with marks missing, taking attendance again would write absences over as here. */
export const attendanceOf = async (sessionIds: readonly string[]) =>
  (
    await Promise.all(
      chunks(sessionIds).map((ids) =>
        allPages<{ session_id: string; student_user_id: string; present: boolean }>(
          (from, to) =>
            db()
              .from("class_attendance")
              .select("session_id, student_user_id, present")
              .in("session_id", ids)
              .order("session_id")
              .order("student_user_id")
              .range(from, to),
          { strict: true }
        )
      )
    )
  ).flat();

/** A Karman tutor: their classes, Private students, sessions, flags and pay. */
async function loadStaff(caller: TutorCaller, nowMs: number): Promise<TutorData> {
  const d = db();
  const scope = await fetchTutorScope(caller.clerkId);
  const cohortIds = scope.cohorts.map((c) => c.id);
  const from = new Date(nowMs - 95 * DAY).toISOString();
  const to = new Date(nowMs + 35 * DAY).toISOString();
  const [students, members, booked, classSessions, rate, needsApproval, records] =
    await Promise.all([
      people(scope.studentClerkIds, "clerk_id"),
      cohortIds.length
        ? needed<{ cohort_id: string; user_id: string; joined_at: string }>(() =>
            d
              .from("cohort_members")
              .select("cohort_id, user_id, joined_at")
              .in("cohort_id", cohortIds)
              .is("left_at", null)
          )
        : Promise.resolve([]),
      allPages<{
        id: string;
        student_id: string;
        scheduled_start: string;
        scheduled_end: string;
        duration_minutes: number | null;
        zoom_join_url: string | null;
        zoom_start_url: string | null;
        status: string;
        recap_email_sent: boolean | null;
        session_id: string | null;
      }>(
        (at, end) =>
          d
            .from("bookings")
            .select(
              "id, student_id, scheduled_start, scheduled_end, duration_minutes, zoom_join_url, zoom_start_url, status, recap_email_sent, session_id"
            )
            .eq("tutor_id", caller.userId)
            .is("cohort_id", null)
            .gte("scheduled_start", from)
            .lte("scheduled_start", to)
            .order("scheduled_start")
            .order("id")
            .range(at, end),
        { strict: true }
      ),
      cohortIds.length
        ? allPages<{
            id: string;
            cohort_id: string;
            scheduled_start: string;
            scheduled_end: string;
            duration_minutes: number | null;
            zoom_join_url: string | null;
            status: string;
            recap_email_sent: boolean | null;
          }>(
            (at, end) =>
              d
                .from("sessions")
                .select(
                  "id, cohort_id, scheduled_start, scheduled_end, duration_minutes, zoom_join_url, status, recap_email_sent"
                )
                .in("cohort_id", cohortIds)
                .gte("scheduled_start", from)
                .lte("scheduled_start", to)
                .order("scheduled_start")
                .order("id")
                .range(at, end),
            { strict: true }
          )
        : Promise.resolve([]),
      d
        .from("users")
        .select("hourly_rate")
        .eq("id", caller.userId)
        .maybeSingle()
        .then((r) => (r.data as { hourly_rate: number | null } | null)?.hourly_rate ?? null),
      payNeedsApproval(),
      // the pay records (src/lib/tutor-pay/rules.ts); one still to be paid is read however old it is,
      // because Pay out sends it (payout-actions.ts)
      rows<PaidSession>(
        d
          .from("sessions")
          .select(
            "id, status, scheduled_start, duration_minutes, tutor_hours, payout_amount, recap_email_sent, payout_status, pay_approved_at, pay_held_at"
          )
          .eq("tutor_id", caller.userId)
          .neq("payout_status", "not_eligible")
          .or(`scheduled_start.gte.${from},payout_status.eq.pending`)
      ),
    ]);

  const bookings = await withAttendance(d, booked, nowMs);
  const cohortOf = new Map(members.map((m) => [m.user_id, m.cohort_id]));
  const classSessionIds = classSessions.map((s) => s.id);
  const marks = await attendanceOf(classSessionIds).catch((e: unknown) => {
    console.error("[tutor portal] the attendance could not be read:", e);
    return null;
  });
  const taken = new Set((marks ?? []).map((m) => m.session_id));
  // a class made up at a workshop no longer counts
  const absences = await classesMissed(
    d,
    marks ?? [],
    new Map(classSessions.map((s) => [s.id, s.scheduled_start]))
  );

  const byId = new Map(students.map((s) => [s.id, s]));
  const nextAt = new Map<string, string>();
  for (const b of bookings)
    if (
      b.status === "scheduled" &&
      Date.parse(b.scheduled_end) > nowMs &&
      !nextAt.has(b.student_id)
    )
      nextAt.set(b.student_id, b.scheduled_start);

  const asked = await asksOf(caller.userId, bookings);
  const className = new Map(scope.cohorts.map((c) => [c.id, c.name]));
  // a session with no meeting of its own opens on the tutor's personal Zoom link (Account)
  const own = (await personalZoomLinks(d, [caller.userId]).catch(() => new Map())).get(
    caller.userId
  ) as string | undefined;
  const recordings = await recordingViews(d, bookings, nowMs);
  const sessions: TutorSession[] = [
    ...bookings
      .filter((b) => b.status !== "cancelled")
      .map((b) => ({
        id: b.id,
        kind: "private" as const,
        start: b.scheduled_start,
        end: b.scheduled_end,
        minutes: b.duration_minutes ?? 60,
        who: byId.get(b.student_id) ? nameOf(byId.get(b.student_id)!) : "Student",
        studentId: b.student_id,
        cohortId: null,
        // the tutor's own link starts the meeting; the student's joins it
        joinUrl: b.zoom_start_url ?? b.zoom_join_url ?? own ?? null,
        status: b.status,
        noteSent: !!b.recap_email_sent,
        marked: false,
        asked: asked.get(b.id),
        came: b.came,
        recording: recordings.get(b.id),
      })),
    ...classSessions
      .filter((s) => s.status !== "cancelled")
      .map((s) => ({
        id: s.id,
        kind: "class" as const,
        start: s.scheduled_start,
        end: s.scheduled_end,
        minutes: s.duration_minutes ?? 60,
        who: className.get(s.cohort_id) ?? "Class",
        studentId: null,
        cohortId: s.cohort_id,
        joinUrl: s.zoom_join_url ?? own ?? null,
        status: s.status,
        noteSent: !!s.recap_email_sent,
        // not known: it is not asked for, since it may have been taken
        marked: !marks || taken.has(s.id),
      })),
  ].sort((a, b) => a.start.localeCompare(b.start));

  const roster = await glance(
    students,
    (p) => {
      const cohortId = cohortOf.get(p.id) ?? null;
      const joinedAt = members.find((m) => m.user_id === p.id)?.joined_at;
      return { track: cohortId ? "cohort" : "private", cohortId, joinedAt };
    },
    nowMs,
    absences,
    nextAt,
    caller.zone,
    await awayOf(caller.userId),
    await offNow(students, cohortOf, scope.cohorts)
  );
  const classes: TutorClass[] = scope.cohorts.map((c) => ({
    id: c.id,
    name: c.name,
    status: c.status,
    memberIds: members.filter((m) => m.cohort_id === c.id).map((m) => m.user_id),
  }));
  const [flags, unread, families, proAsks, chatMarks, setup, tour] = await Promise.all([
    openFlags(roster),
    unreadChats(caller.userId, roster),
    familiesOf(caller.userId, roster).catch(
      (e: unknown) => (console.error("[tutor portal] parents could not be read:", e), null)
    ),
    proAsksOf(roster, nowMs),
    chatMarksOf(roster),
    setupOf(caller.userId),
    tourState(caller.userId),
  ]);
  return {
    kind: "staff",
    name: caller.name,
    first: caller.first,
    isAdmin: caller.role === "admin",
    readOnly: caller.readOnly,
    students: roster,
    sessions,
    classes,
    flags,
    unread,
    families,
    proAsks,
    chatMarks,
    setup,
    pay: {
      rate,
      rows: payRows(
        [
          ...bookings.map((b) => ({
            id: b.id,
            kind: "private" as const,
            sessionId: b.session_id,
            who: byId.get(b.student_id) ? nameOf(byId.get(b.student_id)!) : "Student",
            start: b.scheduled_start,
            end: b.scheduled_end,
            minutes: b.duration_minutes ?? 60,
            status: b.status,
            noteSent: !!b.recap_email_sent,
          })),
          ...classSessions.map((c) => ({
            id: c.id,
            kind: "class" as const,
            sessionId: c.id,
            who: className.get(c.cohort_id) ?? "Class",
            start: c.scheduled_start,
            end: c.scheduled_end,
            minutes: c.duration_minutes ?? 60,
            status: c.status,
            noteSent: !!c.recap_email_sent,
          })),
        ],
        records,
        rate,
        needsApproval,
        nowMs
      ),
    },
    seats: null,
    tour,
    now: new Date(nowMs).toISOString(),
  };
}

async function openFlags(roster: RosterStudent[]): Promise<FlaggedQuestion[]> {
  if (roster.length === 0) return [];
  const byClerk = new Map(roster.map((s) => [s.clerkId, s.id]));
  const flags = await rows<{
    id: string;
    question_id: string;
    student_id: string;
    flag_note: string | null;
    created_at: string;
  }>(
    db()
      .from("flagged_questions")
      .select("id, question_id, student_id, flag_note, created_at")
      .in("student_id", [...byClerk.keys()])
      .eq("resolved", false)
      .neq("node_id", "problem-report")
      .order("created_at", { ascending: false })
      .limit(100)
  );
  return flags.map((f) => ({
    id: f.id,
    questionId: f.question_id,
    studentId: byClerk.get(f.student_id) ?? "",
    note: f.flag_note,
    at: f.created_at,
  }));
}

/** Their students whose SAT date waits for a yes to keep Pro open. */
async function proAsksOf(roster: RosterStudent[], nowMs: number): Promise<ProAsk[]> {
  try {
    const asks = await dateAsks(
      roster.map((s) => s.clerkId),
      new Date(nowMs)
    );
    return asks.map(({ userId, date, until, over, hours }) => ({
      studentId: userId,
      date,
      until,
      over,
      hours,
    }));
  } catch (e) {
    console.error("[tutor portal] the SAT dates waiting for a yes could not be read:", e);
    return [];
  }
}

/** What students have written that the tutor has not opened, one row a student. */
async function unreadChats(userId: string, roster: RosterStudent[]): Promise<UnreadChat[]> {
  if (roster.length === 0) return [];
  const got = await rows<{
    sender_id: string;
    content: string | null;
    question: unknown;
    created_at: string;
  }>(
    db()
      .from("direct_messages")
      .select("sender_id, content, question, created_at")
      .eq("recipient_id", userId)
      .in(
        "sender_id",
        roster.map((s) => s.id)
      )
      .is("read_at", null)
      .neq("moderation_status", "rejected")
      .order("created_at", { ascending: false })
      .limit(200)
  );
  // a chat a refund has closed is not one to open; one where that cannot be read shows no words
  const checked = await closedAmong(userId, [...new Set(got.map((m) => m.sender_id))]).catch(
    (e: unknown) => (console.error("[tutor portal] closed chats could not be read:", e), null)
  );
  const by = new Map<string, UnreadChat>();
  for (const m of got) {
    if (checked?.closed.has(m.sender_id)) continue;
    const seen = by.get(m.sender_id);
    if (seen) seen.count++;
    else
      by.set(m.sender_id, {
        studentId: m.sender_id,
        count: 1,
        last:
          !checked || checked.unread.has(m.sender_id)
            ? "New message"
            : m.content?.trim() || (m.question ? "Sent a question" : "Sent a picture"),
        at: m.created_at,
      });
  }
  return [...by.values()];
}

/** An affiliate tutor: the students on their code, when they meet, the code and its seats. */
async function loadAffiliate(caller: TutorCaller, nowMs: number): Promise<TutorData> {
  const overview = await again(() => getAffiliateOverview(affiliateDeps, caller.clerkId));
  const ids = overview?.students.map((s) => s.student.id) ?? [];
  const [who, own, calendar] = await Promise.all([
    people(ids, "id"),
    again(() => ownSessions(caller.userId, ids, nowMs)),
    tutorCalendar(caller),
  ]);
  const nextAt = new Map<string, string>();
  for (const s of own)
    if (Date.parse(s.end) > nowMs && !nextAt.has(s.studentId)) nextAt.set(s.studentId, s.start);
  const roster = await glance(
    who,
    () => ({ track: "code", cohortId: null }),
    nowMs,
    new Map(),
    nextAt,
    caller.zone,
    await awayOf(caller.userId),
    // no homework is set while the plan is off
    new Set(overview?.access === "active" ? [] : who.map((p) => p.clerk_id))
  );
  const nameById = new Map(roster.map((s) => [s.id, s.name]));
  return {
    kind: "affiliate",
    name: caller.name,
    first: caller.first,
    isAdmin: false,
    readOnly: caller.readOnly,
    students: roster,
    sessions: own.map((s) => ({
      id: s.id,
      kind: "own" as const,
      start: s.start,
      end: s.end,
      minutes: s.minutes,
      who: nameById.get(s.studentId) ?? "Student",
      studentId: s.studentId,
      cohortId: null,
      joinUrl: s.join,
      status: s.missed ? "no_show" : "scheduled",
      noteSent: s.sent,
      marked: false,
    })),
    classes: [],
    flags: await openFlags(roster),
    unread: [],
    setup: null,
    pay: null,
    seats: overview
      ? {
          code: overview.code,
          used: overview.seats.used,
          limit: overview.seats.limit,
          active: overview.access === "active",
          status: overview.subscription?.status ?? null,
          renews:
            overview.subscription?.status === "past_due"
              ? tutorGraceEndsAt(overview.subscription)
              : (overview.subscription?.currentPeriodEnd ?? null),
          ends: overview.subscription && tutorPlanEndsAt(overview.subscription),
        }
      : { code: null, used: 0, limit: 0, active: false, status: null, renews: null, unread: true },
    // a plan that has ended has its calendar taken out
    calendar: overview?.access === "active" ? calendar : null,
    tour: await tourState(caller.userId),
    now: new Date(nowMs).toISOString(),
  };
}

export function loadTutorData(caller: TutorCaller, nowMs = Date.now()): Promise<TutorData> {
  return caller.kind === "affiliate" ? loadAffiliate(caller, nowMs) : loadStaff(caller, nowMs);
}
