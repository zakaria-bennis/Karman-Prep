// ============================================================
// Calendar feed: secret links and the data behind them.
//
// A link belongs to one Karman user. A student's feed lists their own
// sessions, classes, saved workshops and due dates; a parent's feed lists the same for
// every linked student; a tutor's, what they teach (./tutor.ts). Nothing else is reachable through a token.
// ============================================================

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getPlan } from "@/lib/plans";
import { CLASS_BOOKING, hasClassSeat } from "@/lib/plans/class-seat";
import { loadStudentHomework } from "@/lib/student/homework";
import { showsCalendar, studentPlan } from "@/lib/student/plan-gate";
import { createAdminClient } from "@/lib/supabase/server";
import { zoneFor } from "@/lib/mail/session-at";
import {
  OWN_SESSION_COLUMNS,
  ownSessionsOfStudent,
  type OwnSessionRow,
} from "@/lib/tutor-portal/own-sessions";
import { needed } from "@/lib/tutor-portal/paged";
import { personalZoomLinks } from "@/lib/tutor-portal/zoom-links";
import { buildIcsCalendar } from "./ics";
import { noteRead, tutorFeedEvents, type TutorOwner } from "./tutor";
import {
  sortFeedEvents,
  studentFeedEvents,
  type FeedBookingRow,
  type FeedDueRow,
  type StudentFeedRows,
} from "./events";

/** 32 random bytes as base64url: 43 characters, no padding. */
export const feedTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** How far back and ahead the feed reaches. */
const PAST_DAYS = 60;
const FUTURE_DAYS = 400;
const MAX_ROWS_PER_SOURCE = 500;

export function generateFeedToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Returns the user's link token, creating one on first use. */
export async function getOrCreateFeedToken(userId: string): Promise<string> {
  const supabase = createAdminClient();
  const { data: existing, error } = await supabase
    .from("calendar_feed_tokens")
    .select("token")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (existing?.token) return existing.token;

  // ignoreDuplicates keeps a concurrent first visit from replacing the other's token.
  const { error: insertError } = await supabase
    .from("calendar_feed_tokens")
    .upsert(
      { user_id: userId, token: generateFeedToken() },
      { onConflict: "user_id", ignoreDuplicates: true }
    );
  if (insertError) throw insertError;
  const { data: saved, error: readError } = await supabase
    .from("calendar_feed_tokens")
    .select("token")
    .eq("user_id", userId)
    .single();
  if (readError) throw readError;
  return saved.token;
}

/** Replaces the user's token; every calendar subscribed to the old link stops updating. */
export async function resetFeedToken(userId: string): Promise<string> {
  const supabase = createAdminClient();
  const token = generateFeedToken();
  const { error } = await supabase
    .from("calendar_feed_tokens")
    .upsert(
      { user_id: userId, token, created_at: new Date().toISOString(), ...UNREAD },
      { onConflict: "user_id" }
    );
  if (error) throw error;
  return token;
}

/** A new link nobody has read yet. Named apart: these columns are newer than the generated types. */
const UNREAD: object = { fetched_at: null, fetched_by: null };

/** Turns the link off; every calendar subscribed to it stops updating. */
export async function removeFeedToken(userId: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("calendar_feed_tokens")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

interface FeedOwner {
  id: string;
  role: string;
  clerk_id: string;
}

interface StudentProfile {
  id: string;
  clerk_id: string;
  first_name: string | null;
  time_zone: string | null;
}

function firstName(join: unknown): string | null {
  const row = (Array.isArray(join) ? join[0] : join) as { first_name?: string | null } | null;
  return row?.first_name?.trim() || null;
}

/** The time a feed covers. */
interface Window {
  from: string;
  to: string;
}

/** An outside tutor's sessions with this student, while they are on that tutor's code. */
async function outsideSessions(
  db: SupabaseClient,
  studentId: string,
  { from, to }: Window
): Promise<FeedBookingRow[]> {
  const rows = await needed<OwnSessionRow>(() =>
    db
      .from("tutor_own_sessions")
      .select(OWN_SESSION_COLUMNS)
      .eq("student_user_id", studentId)
      .is("canceled_at", null)
      .gte("starts_at", from)
      .lte("starts_at", to)
      .order("starts_at", { ascending: true })
      .limit(MAX_ROWS_PER_SOURCE)
  );
  return (await ownSessionsOfStudent(studentId, rows)).map((s) => ({
    id: s.id,
    plan_tier: "own",
    title: "Session",
    scheduled_start: s.start,
    scheduled_end: s.end,
    zoom_join_url: s.join,
    tutor_name: s.tutor,
  }));
}

/** The workshops they saved a spot in, while their plan has workshops. */
async function savedWorkshops(
  db: SupabaseClient,
  student: StudentProfile,
  { from, to }: Window
): Promise<FeedBookingRow[]> {
  const spots = await needed<{ event_id: string }>(() =>
    db
      .from("live_event_rsvps")
      .select("event_id")
      .eq("user_id", student.id)
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS_PER_SOURCE)
  );
  if (!spots.length) return [];
  const plan = await getPlan(student.clerk_id);
  if (!showsCalendar(studentPlan(plan.planId, plan.entitlements))) return [];
  const events = await needed<{
    id: string;
    title: string;
    starts_at: string;
    ends_at: string;
    join_url: string | null;
  }>(() =>
    db
      .from("live_events")
      .select("id, title, starts_at, ends_at, join_url")
      .in(
        "id",
        spots.map((s) => s.event_id)
      )
      .eq("kind", "workshop")
      .is("cancelled_at", null)
      .gte("starts_at", from)
      .lte("starts_at", to)
  );
  return events.map((e) => ({
    id: e.id,
    plan_tier: "workshop",
    title: `Workshop: ${e.title}`,
    scheduled_start: e.starts_at,
    scheduled_end: e.ends_at,
    zoom_join_url: e.join_url,
    tutor_name: null,
  }));
}

/** The live classes of these cohorts. */
async function classSessions(
  db: SupabaseClient,
  cohortIds: readonly string[],
  { from, to }: Window
): Promise<TaughtRow[]> {
  if (!cohortIds.length) return [];
  return needed<TaughtRow>(() =>
    db
      .from("sessions")
      .select(
        "id, tutor_id, scheduled_start, scheduled_end, zoom_join_url, tutor:users!sessions_tutor_id_fkey ( first_name )"
      )
      .in("cohort_id", cohortIds)
      .in("status", ["scheduled", "completed"])
      .gte("scheduled_start", from)
      .lte("scheduled_start", to)
      .order("scheduled_start", { ascending: true })
      .limit(MAX_ROWS_PER_SOURCE)
  ).then((rows) => rows.map((row) => ({ ...row, plan_tier: CLASS_BOOKING })));
}

/** A 1:1 session or a class, with who teaches it. */
interface TaughtRow extends Omit<FeedBookingRow, "tutor_name"> {
  tutor_id: string;
  tutor: unknown;
}

const idOf = (key: string) => key.slice(key.indexOf(":") + 1);

/** What a tutor or a school set them and is still to do, by its day, as Homework lists it. Posts of a class and
 *  practice with an hour are read on their own; `done`: the ids of what is finished, that practice too. */
async function setWork(
  student: StudentProfile,
  now: Date,
  window: Window
): Promise<{ due: FeedDueRow[]; done: Set<string> }> {
  const { items, failed } = await loadStudentHomework(
    { userId: student.id, clerkId: student.clerk_id },
    { withResults: false, nowMs: now.getTime() }
  );
  if (failed) throw new Error("the student's homework could not be read");
  const done = new Set(items.flatMap((i) => (i.state === "done" ? [idOf(i.key)] : [])));
  const due = items.flatMap((item) =>
    item.state !== "done" &&
    item.dueOn &&
    item.dueOn >= window.from.slice(0, 10) &&
    item.dueOn <= window.to.slice(0, 10)
      ? [
          {
            id: idOf(item.key),
            title: item.title,
            body: item.note,
            due_at: null,
            due_on: item.dueOn,
            context: item.source === "school" ? item.from : null,
            href: "/dashboard/student?page=homework",
          },
        ]
      : []
  );
  return { due, done };
}

async function loadStudentRows(
  supabase: ReturnType<typeof createAdminClient>,
  student: StudentProfile,
  studentLabel: string | null,
  now: Date
): Promise<StudentFeedRows> {
  const from = new Date(now.getTime() - PAST_DAYS * 86_400_000).toISOString();
  const to = new Date(now.getTime() + FUTURE_DAYS * 86_400_000).toISOString();

  const window = { from, to };
  const untyped = supabase as unknown as SupabaseClient;

  const bookingsQuery = supabase
    .from("bookings")
    .select(
      "id, tutor_id, plan_tier, scheduled_start, scheduled_end, zoom_join_url, status, tutor:users!bookings_tutor_id_fkey ( first_name )"
    )
    .eq("student_id", student.id)
    .in("status", ["scheduled", "completed"])
    .gte("scheduled_start", from)
    .lte("scheduled_start", to)
    .order("scheduled_start", { ascending: true })
    .limit(MAX_ROWS_PER_SOURCE);

  const membershipQuery = supabase
    .from("cohort_members")
    .select("cohort_id, cohort:cohorts ( name )")
    .eq("user_id", student.id)
    .is("left_at", null);

  // catalog_assignments is not in the generated Database types yet (see
  // src/lib/catalog-assignments/store.ts), so read it through an untyped client.
  const practiceQuery = untyped
    .from("catalog_assignments")
    .select("id, title, catalog_skill_id, due_at")
    .eq("student_clerk_id", student.clerk_id)
    .eq("status", "active")
    .not("due_at", "is", null)
    .gte("due_at", from)
    .lte("due_at", to)
    .limit(MAX_ROWS_PER_SOURCE);

  const [bookings, memberships, practice, seat, work, outside, workshops] = await Promise.all([
    bookingsQuery,
    membershipQuery,
    practiceQuery,
    hasClassSeat(student.clerk_id),
    setWork(student, now, window),
    outsideSessions(untyped, student.id, window),
    savedWorkshops(untyped, student, window),
  ]);
  if (bookings.error) throw bookings.error;
  if (memberships.error) throw memberships.error;
  if (practice.error) throw practice.error;

  const cohortNames = new Map<string, string>();
  for (const row of seat ? (memberships.data ?? []) : []) {
    const cohort = (Array.isArray(row.cohort) ? row.cohort[0] : row.cohort) as {
      name?: string;
    } | null;
    cohortNames.set(row.cohort_id, cohort?.name ?? "Your class");
  }

  let homework: FeedDueRow[] = [];
  if (cohortNames.size > 0) {
    const { data, error } = await supabase
      .from("cohort_homework")
      .select("id, cohort_id, title, body, due_at")
      .in("cohort_id", [...cohortNames.keys()])
      .not("due_at", "is", null)
      .gte("due_at", from)
      .lte("due_at", to)
      .limit(MAX_ROWS_PER_SOURCE);
    if (error) throw error;
    homework = (data ?? []).flatMap((row) =>
      row.due_at
        ? [
            {
              id: row.id,
              title: row.title,
              body: row.body,
              due_at: row.due_at,
              context: cohortNames.get(row.cohort_id) ?? null,
              href: null,
            },
          ]
        : []
    );
  }

  const taught: TaughtRow[] = [
    ...(bookings.data ?? []).filter((row) => seat || row.plan_tier !== CLASS_BOOKING),
    ...(await classSessions(untyped, [...cohortNames.keys()], window)),
  ];
  // one with no meeting of its own is held in the tutor's own room, as in the portal
  const links = await personalZoomLinks(
    untyped,
    taught.map((row) => row.tutor_id)
  );

  const practiceRows = (
    (practice.data ?? []) as {
      id: string;
      title: string;
      catalog_skill_id: string;
      due_at: string;
    }[]
  ).filter((row) => !work.done.has(row.id));

  const { timeZone, named: zoneNamed } = zoneFor(student.time_zone);
  return {
    studentId: student.id,
    studentLabel,
    timeZone,
    zoneNamed,
    bookings: [
      ...taught.map(
        (row): FeedBookingRow => ({
          id: row.id,
          plan_tier: row.plan_tier,
          scheduled_start: row.scheduled_start,
          scheduled_end: row.scheduled_end,
          zoom_join_url: row.zoom_join_url ?? links.get(row.tutor_id) ?? null,
          tutor_name: firstName(row.tutor),
        })
      ),
      ...workshops,
      ...outside,
    ],
    homework: [...homework, ...work.due],
    practice: practiceRows.map((row) => ({
      id: row.id,
      title: row.title,
      body: null,
      due_at: row.due_at,
      context: null,
      href: `/learn/practice/${encodeURIComponent(row.catalog_skill_id)}?assignment=${encodeURIComponent(row.id)}`,
    })),
  };
}

async function studentsForOwner(
  supabase: ReturnType<typeof createAdminClient>,
  owner: FeedOwner
): Promise<StudentProfile[]> {
  const columns = "id, clerk_id, first_name, time_zone";
  if (owner.role === "student") {
    const { data, error } = await supabase.from("users").select(columns).eq("id", owner.id);
    if (error) throw error;
    return (data ?? []) as StudentProfile[];
  }
  if (owner.role === "parent") {
    const { data: links, error } = await supabase
      .from("parent_student_links")
      .select("student_user_id")
      .eq("parent_user_id", owner.id);
    if (error) throw error;
    const ids = (links ?? []).map((link) => link.student_user_id);
    if (!ids.length) return [];
    const { data, error: usersError } = await supabase
      .from("users")
      .select(columns)
      .in("id", ids)
      .eq("role", "student");
    if (usersError) throw usersError;
    return (data ?? []) as StudentProfile[];
  }
  return [];
}

/**
 * Builds the .ics body for a token, or null when the token is unknown or
 * belongs to an account without a calendar (admins, schools).
 */
export async function buildFeedForToken(
  rawToken: string,
  siteUrl: string,
  now: Date = new Date(),
  agent: string | null = null
): Promise<string | null> {
  const parsed = feedTokenSchema.safeParse(rawToken);
  if (!parsed.success) return null;
  const supabase = createAdminClient();
  const { data: link, error } = await supabase
    .from("calendar_feed_tokens")
    .select("user_id, owner:users!calendar_feed_tokens_user_id_fkey ( id, role, clerk_id )")
    .eq("token", parsed.data)
    .maybeSingle();
  if (error) throw error;
  const owner = (Array.isArray(link?.owner) ? link.owner[0] : link?.owner) as FeedOwner | null;
  if (!link || !owner) return null;
  if (owner.role === "tutor" || owner.role === "affiliate_tutor") {
    const events = sortFeedEvents(await tutorFeedEvents(owner satisfies TutorOwner, now));
    await noteRead(parsed.data, agent, now);
    return buildIcsCalendar({
      name: "Karman",
      description: "Your sessions from Karman. Move or cancel them in Karman.",
      generatedAt: now,
      events,
    });
  }
  if (owner.role !== "student" && owner.role !== "parent") return null;

  const students = await studentsForOwner(supabase, owner);
  const isParent = owner.role === "parent";
  const perStudent = await Promise.all(
    students.map((student) =>
      loadStudentRows(supabase, student, isParent ? (student.first_name ?? "Student") : null, now)
    )
  );
  const events = sortFeedEvents(perStudent.flatMap((rows) => studentFeedEvents(rows, siteUrl)));
  return buildIcsCalendar({
    name: "Karman",
    description: isParent
      ? "Karman sessions, classes and due dates for your students."
      : "Your Karman sessions, classes and due dates.",
    generatedAt: now,
    events,
  });
}
