// The tutor portal's first screen, read on the server for the signed-in tutor: their students with a glance at each,
// sessions and classes around today, open flags, pay (Karman tutors) or seats (affiliate tutors). One student: student.ts.
import "server-only";
import type { SupabaseClient as Db } from "@supabase/supabase-js";
import { withClosed } from "@/lib/attendance/closed";
import { withAttendance } from "@/lib/attendance/read";
import { recordingViews } from "@/lib/recordings/read";
import { asksOf } from "@/lib/bookings/move-asks";
import { withoutRegistrant } from "@/lib/integrations/zoom/url";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchTutorScope } from "@/lib/supabase/queries/tutor";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { tutorGraceEndsAt, tutorPlanEndsAt } from "@/lib/tutor-affiliate/rules";
import { getAffiliateOverview } from "@/lib/tutor-affiliate/service";
import { chatMarksOf } from "./chat-marks";
import { dateAsks } from "@/lib/student/keep-pro-open";
import { tutorCalendar } from "@/lib/tutor-calendar/connection";
import { classesMissed } from "@/lib/guarantee/make-up";
import { attendanceOf } from "./attendance-of";
import { awayOf } from "./away";
import { tourState } from "./tour-state";
import { nameOnly } from "./name-only";
import { ownLetters } from "./own-letters";
import { ownSessions } from "./own-sessions";
import { personalZoomLinks } from "./zoom-links";
import type { TutorCaller } from "./access";
import { finishedSets } from "./finished-sets";
import { finishedAt } from "./homework-done";
import { seesHomework } from "./homework-seen";
import { finishedSat, hasHomework } from "./homework-list";
import { offNow } from "./homework-off";
import { again, allPages, chunks, dayIn, needed, neededOf, pagesOf, rows } from "./paged";
import { closedClassStudents, listedFamilies, unreadChats, unreadClasses } from "./unread-chats";
import { CLASS_TIERS } from "@/lib/tutor-pay/class-rules";
import { classesFrom } from "@/lib/tutor-pay/classes";
import { onSchoolStaff } from "@/lib/tutor-pay/school-staff";
import { payNeedsApproval } from "@/lib/tutor-pay/setting";
import { ledUnpaid } from "@/lib/tutor-pay/workshops";
import { payoutsOf } from "./payouts";
import { pastDays } from "./class-day";
import { payRows, taughtClasses, type PaidSession } from "./pay";
import { olderTests } from "@/lib/portal/exam-scores";
import { predictionsOf, type FinishedSitting } from "./predictions";
import { firstNameOr, fullNameOr } from "./person-name";
import { satDateOf, slipOf, trackFor } from "./rules";
import { setupOf } from "./setup-of";
import type {
  FlaggedQuestion,
  ProAsk,
  RosterStudent,
  TutorClass,
  TutorData,
  TutorSession,
} from "./types";

const DAY = 86_400_000;
const db = () => createAdminClient() as unknown as Db;

export type Person = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  sat_test_date: string | null;
  created_at: string | null;
  time_zone: string | null;
  /** When they joined this tutor: by code, in a class, or as a Private student. */
  since?: string;
};

const nameOf = (p: Pick<Person, "first_name" | "last_name"> | undefined) =>
  fullNameOr(p, "Student");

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
  off: ReadonlySet<string> = new Set(),
  /** Counts only the homework they see (homework-seen.ts). */
  by: TutorCaller | null = null
): Promise<RosterStudent[]> {
  if (people.length === 0) return [];
  const d = db();
  const clerkIds = people.map((p) => p.clerk_id);
  const userIds = people.map((p) => p.id);
  const since60 = new Date(nowMs - 60 * DAY).toISOString();
  const since7 = new Date(nowMs - 7 * DAY).toISOString();
  // each list is read a page at a time: one read stops at 1,000 rows (./paged.ts)
  const [runs, sets, sittings, homework, flags, older, answers] = await Promise.all([
    pagesOf<{
      id: string;
      student_id: string;
      started_at: string;
      completed_at: string | null;
    }>(clerkIds, (some, from, to) =>
      d
        .from("quiz_runs")
        .select("id, student_id, started_at, completed_at")
        .in("student_id", some)
        .gte("started_at", since60)
        .order("id")
        .range(from, to)
    ),
    finishedSets(d, clerkIds),
    pagesOf<FinishedSitting>(clerkIds, (some, from, to) =>
      d
        .from("exam_sittings")
        .select("id, student_id, form, completed_at, result")
        .in("student_id", some)
        .not("completed_at", "is", null)
        .order("id")
        .range(from, to)
    ),
    pagesOf<{
      student_user_id: string;
      assigned_by_user_id: string;
      status: string;
      due_on: string | null;
      kind: string;
      target_id: string | null;
      created_at: string;
    }>(userIds, (some, from, to) =>
      d
        .from("tutor_homework")
        .select("student_user_id, assigned_by_user_id, status, due_on, kind, target_id, created_at")
        .in("student_user_id", some)
        .neq("status", "cancelled")
        .order("created_at")
        .order("id")
        .range(from, to)
    ),
    pagesOf<{ student_id: string }>(clerkIds, (some, from, to) =>
      d
        .from("flagged_questions")
        .select("student_id")
        .in("student_id", some)
        .eq("resolved", false)
        .neq("node_id", "problem-report")
        .order("student_id")
        .order("id")
        .range(from, to)
    ),
    olderTests(d, clerkIds),
    // this week's answers only: a busy roster's sixty days are tens of thousands of rows
    Promise.all(
      chunks(clerkIds, 10).map((ids) =>
        allPages<{ run_id: string; answered_at: string }>((from, to) =>
          d
            .from("quiz_run_responses")
            .select("run_id, answered_at")
            .in("student_id", ids)
            .gte("answered_at", since7)
            // a question the clock ran out on is kept as a blank row: not an answer
            .neq("student_answer", "")
            .order("answered_at")
            .order("id")
            .range(from, to)
        )
      )
    ).then((parts) => parts.flat()),
  ]);
  const runOwner = new Map(runs.map((r) => [r.id, r.student_id]));
  const week = new Map<string, number>();
  const last = new Map<string, string>();
  for (const a of answers) {
    const who = runOwner.get(a.run_id);
    if (!who) continue;
    week.set(who, (week.get(who) ?? 0) + 1);
    if (a.answered_at > (last.get(who) ?? "")) last.set(who, a.answered_at);
  }
  // nothing answered this week: the last practice they finished, or began before it. One begun this week with no
  // answer was only opened, which is no work
  for (const r of runs) {
    const at = r.completed_at ?? (Date.parse(r.started_at) < nowMs - 7 * DAY ? r.started_at : "");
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
    if (by && !seesHomework(by, h)) continue;
    const mine = sets.filter((r) => r.student_id === clerkOf.get(h.student_user_id));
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
        first: firstNameOr(p, "Student"),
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
            // classes missed count for a Private student of the class too
            track: cohortId ? "cohort" : track,
            lastActive,
            joinedAt: p.since ?? p.created_at,
            late,
            absences: absences.get(p.id) ?? 0,
            awayUntil,
          },
          nowMs,
          today
        ),
        nextAt: next,
        testDate: satDateOf(p.sat_test_date, nowMs),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** These people. Throws when they cannot be read. */
export const people = (ids: string[], by: "id" | "clerk_id") =>
  neededOf<Person>(ids, (some) =>
    db()
      .from("users")
      .select("id, clerk_id, first_name, last_name, email, sat_test_date, created_at, time_zone")
      .in(by, some)
  );

/** A Karman tutor: their classes, Private students, sessions, flags and pay. */
async function loadStaff(caller: TutorCaller, nowMs: number): Promise<TutorData> {
  const d = db();
  const scope = await fetchTutorScope(caller.clerkId);
  const cohortIds = scope.cohorts.map((c) => c.id);
  const from = new Date(nowMs - 98 * DAY).toISOString();
  const to = new Date(nowMs + 35 * DAY).toISOString();
  const paying = payoutsOf(d, caller.userId);
  const paidFrom = classesFrom();
  const school = onSchoolStaff(caller.userId).catch(() => null);
  const led = ledUnpaid(caller.userId, nowMs);
  const pastClasses = pastDays(caller.userId, cohortIds, from, nowMs);
  const inClosed = closedClassStudents(caller.userId, scope.studentClerkIds);
  const [students, members, given, booked, classSessions, rate, needsApproval, records] =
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
      needed<{ student_user_id: string; started_at: string }>(() =>
        d
          .from("tutor_assignments")
          .select("student_user_id, started_at")
          .eq("tutor_user_id", caller.userId)
          .is("ended_at", null)
      ),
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
            .not("plan_tier", "in", CLASS_TIERS)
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
            tutor_id: string;
            scheduled_start: string;
            scheduled_end: string;
            duration_minutes: number | null;
            zoom_join_url: string | null;
            status: string;
            recap_email_sent: boolean | null;
            held_at: string | null;
          }>(
            (at, end) =>
              d
                .from("sessions")
                .select(
                  "id, cohort_id, tutor_id, scheduled_start, scheduled_end, duration_minutes, zoom_join_url, status, recap_email_sent, held_at"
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
      // the pay records; one still to be paid is read however old it is, because Pay out sends it
      allPages<PaidSession>((at, end) =>
        d
          .from("sessions")
          .select(
            "id, status, scheduled_start, duration_minutes, tutor_hours, payout_amount, recap_email_sent, payout_status, payout_request_id, pay_approved_at, pay_held_at, cohort:cohorts (name), workshop:live_events (title)"
          )
          .eq("tutor_id", caller.userId)
          .neq("payout_status", "not_eligible")
          .or(`scheduled_start.gte.${from},payout_status.eq.pending`)
          .order("id")
          .range(at, end)
      ),
    ]);

  const cohortOf = new Map(members.map((m) => [m.user_id, m.cohort_id]));
  // none of these needs another, so they are asked for together
  const [{ bookings, recordings }, marks, asked, links, away, off, setup, tour] = await Promise.all(
    [
      withAttendance(d, booked, nowMs).then(async (bookings) => ({
        bookings,
        recordings: await recordingViews(d, bookings, nowMs),
      })),
      attendanceOf(classSessions.map((s) => s.id)).catch((e: unknown) => {
        console.error("[tutor portal] the attendance could not be read:", e);
        return null;
      }),
      asksOf(caller.userId, booked),
      personalZoomLinks(d, [caller.userId, ...classSessions.map((s) => s.tutor_id)]),
      awayOf(caller.userId),
      offNow(students, cohortOf, scope.cohorts),
      setupOf(caller.userId),
      tourState(caller.userId),
    ]
  );
  const past = await pastClasses;
  const taken = new Set([...(marks ?? []), ...past.marks].map((m) => m.session_id));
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

  const className = new Map(scope.cohorts.map((c) => [c.id, c.name]));
  // a session with no meeting of its own opens on the tutor's personal Zoom link (Account)
  const own = links.get(caller.userId);
  const sessions: TutorSession[] = [
    ...bookings
      .filter((b) => b.status !== "cancelled")
      .map((b) => ({
        id: b.id,
        kind: "private" as const,
        start: b.scheduled_start,
        end: b.scheduled_end,
        minutes: b.duration_minutes ?? 60,
        who: nameOf(byId.get(b.student_id)),
        studentId: b.student_id,
        cohortId: null,
        joinUrl: b.zoom_start_url ?? withoutRegistrant(b.zoom_join_url) ?? own ?? null,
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
        joinUrl: s.zoom_join_url ?? links.get(s.tutor_id ?? "") ?? null,
        status: s.status,
        noteSent: !!s.recap_email_sent,
        // not known: it is not asked for, since it may have been taken
        marked: !marks || !!s.held_at || taken.has(s.id),
      })),
  ].sort((a, b) => a.start.localeCompare(b.start));

  // the newest first, so the day kept is the first: one in a class and taught alone counts from the earlier
  const since = new Map(
    [
      ...members.map((m) => [m.user_id, m.joined_at] as const),
      ...given.map((g) => [g.student_user_id, g.started_at] as const),
    ].sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
  );
  const roster = await glance(
    students.map((p) => ({ ...p, since: since.get(p.id) })),
    (p) => {
      const cohortId = cohortOf.get(p.id) ?? null;
      return {
        track: trackFor(
          "staff",
          booked.some((b) => b.student_id === p.id && b.status !== "cancelled"),
          cohortId
        ),
        cohortId,
        joinedAt: members.find((m) => m.user_id === p.id)?.joined_at,
      };
    },
    nowMs,
    absences,
    nextAt,
    caller.zone,
    away,
    off
  );
  const classes: TutorClass[] = scope.cohorts.map((c) => ({
    id: c.id,
    name: c.name,
    status: c.status,
    memberIds: members.filter((m) => m.cohort_id === c.id).map((m) => m.user_id),
  }));
  const closed = await inClosed;
  const [flags, unread, families, proAsks, chatMarks, inClasses] = await Promise.all([
    openFlags(roster),
    unreadChats(caller.userId, [...roster, ...closed]),
    listedFamilies(caller.userId, roster, closed).catch(
      (e: unknown) => (console.error("[tutor portal] parents could not be read:", e), null)
    ),
    proAsksOf(roster, nowMs),
    chatMarksOf(roster),
    unreadClasses(caller.userId, cohortIds).catch(
      (e: unknown) => (console.error("[tutor portal] class chats could not be read:", e), [])
    ),
  ]);
  const payouts = await paying;
  return {
    kind: "staff",
    name: caller.name,
    first: caller.first,
    isAdmin: caller.role === "admin",
    readOnly: caller.readOnly,
    students: roster,
    sessions: await withClosed(d, sessions, nowMs),
    classes,
    flags,
    closed,
    unread,
    unreadClasses: inClasses,
    families,
    proAsks,
    chatMarks,
    setup,
    pay: {
      rate,
      payouts,
      rows: payRows(
        [
          ...bookings.map((b) => ({
            id: b.id,
            kind: "private" as const,
            sessionId: b.session_id,
            who: nameOf(byId.get(b.student_id)),
            start: b.scheduled_start,
            end: b.scheduled_end,
            minutes: b.duration_minutes ?? 60,
            status: b.status,
            noteSent: !!b.recap_email_sent,
          })),
          ...(await led),
          ...taughtClasses(
            [...classSessions, ...past.days],
            [...scope.cohorts, ...past.classes],
            marks && taken,
            {
              tutorId: caller.userId,
              role: caller.role,
              school: await school,
              rate,
              from: await paidFrom,
              now: nowMs,
            }
          ),
        ],
        records,
        rate,
        needsApproval,
        nowMs,
        payouts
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
  // the newest hundred of each part hold the newest hundred of them all
  const parts = await Promise.all(
    chunks([...byClerk.keys()]).map((some) =>
      rows<{
        id: string;
        question_id: string;
        student_id: string;
        flag_note: string | null;
        created_at: string;
      }>(
        db()
          .from("flagged_questions")
          .select("id, question_id, student_id, flag_note, created_at")
          .in("student_id", some)
          .eq("resolved", false)
          .neq("node_id", "problem-report")
          .order("created_at", { ascending: false })
          .limit(100)
      )
    )
  );
  const flags = parts
    .flat()
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 100);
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

/** An affiliate tutor: the students on their code, when they meet, the code and its seats. */
async function loadAffiliate(caller: TutorCaller, nowMs: number): Promise<TutorData> {
  const overview = await again(() => getAffiliateOverview(affiliateDeps, caller.clerkId));
  const on = overview?.access === "active";
  const ids = overview?.students.map((s) => s.student.id) ?? [];
  const [who, own, calendar, away, tour, letters] = await Promise.all([
    people(ids, "id"),
    again(() => ownSessions(caller.userId, ids, nowMs)),
    tutorCalendar(caller),
    awayOf(caller.userId),
    tourState(caller.userId),
    // none can be read while the plan is off
    on ? ownLetters(caller.userId, ids, nowMs) : [],
  ]);
  const nextAt = new Map<string, string>();
  for (const s of own)
    if (Date.parse(s.end) > nowMs && !nextAt.has(s.studentId)) nextAt.set(s.studentId, s.start);
  const joined = new Map(overview?.students.map((s) => [s.student.id, s.link.redeemedAt]));
  const roster = on
    ? await glance(
        who.map((p) => ({ ...p, since: joined.get(p.id) })),
        () => ({ track: "code", cohortId: null }),
        nowMs,
        new Map(),
        nextAt,
        caller.zone,
        away,
        new Set(),
        caller
      )
    : who.map(nameOnly).sort((a, b) => a.name.localeCompare(b.name));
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
      byHand: s.byHand,
      marked: false,
    })),
    letters,
    classes: [],
    flags: on ? await openFlags(roster) : [],
    unread: [],
    setup: null,
    pay: null,
    seats: overview
      ? {
          code: overview.code,
          used: overview.seats.used,
          limit: overview.seats.limit,
          active: on,
          status: overview.subscription?.status ?? null,
          renews:
            overview.subscription?.status === "past_due"
              ? tutorGraceEndsAt(overview.subscription)
              : (overview.subscription?.currentPeriodEnd ?? null),
          ends: overview.subscription && tutorPlanEndsAt(overview.subscription),
        }
      : { code: null, used: 0, limit: 0, active: false, status: null, renews: null, unread: true },
    // a plan that has ended has its calendar taken out
    calendar: on ? calendar : null,
    tour,
    now: new Date(nowMs).toISOString(),
  };
}

export function loadTutorData(caller: TutorCaller, nowMs = Date.now()): Promise<TutorData> {
  return caller.kind === "affiliate" ? loadAffiliate(caller, nowMs) : loadStaff(caller, nowMs);
}
