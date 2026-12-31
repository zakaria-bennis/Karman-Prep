import "server-only";
/*
 * Private tutoring in one place (the owners' research: "nobody can see the hours left in a package").
 * Hours bought are the package's hours (PRIVATE_PACKAGES in offer.ts) plus any extra hours; hours used
 * are completed sessions, by their length. Students on a private plan with no tutor are waiting.
 */
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { adb, fullName, rows } from "./db";
import { must, peopleBy } from "./needs-read";

export interface PrivateStudent {
  id: string;
  name: string;
  plan: string;
  bought: number;
  used: number;
  booked: number;
  left: number;
  tutor: { id: string; name: string } | null;
  next: string | null;
  since: string;
}

export interface CalendarItem {
  id: string;
  at: string;
  minutes: number;
  tutorId: string | null;
  tutor: string;
  studentId: string;
  student: string;
}

export interface PrivateData {
  students: PrivateStudent[];
  waiting: PrivateStudent[];
  tutors: Array<{ id: string; name: string; students: number; thisWeek: number }>;
  calendar: CalendarItem[];
  sold: { packages: number; hours: number; extra: number };
}

type U = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: string;
};

/** Whose tutor a student has: the open assignment, else the tutor of a session that was not canceled. */
const tutorIdOf = (
  studentId: string,
  assignments: readonly { tutor_user_id: string; student_user_id: string }[],
  bookings: readonly { student_id: string; tutor_id: string | null }[]
): string | null =>
  assignments.find((x) => x.student_user_id === studentId)?.tutor_user_id ??
  bookings.find((b) => b.student_id === studentId && b.tutor_id)?.tutor_id ??
  null;

const planName = (id: string) => (id === "private-20" ? "Private 20" : "Private 10");

export interface NoTutorYet {
  id: string;
  name: string;
  email: string | null;
  plan: string;
  since: string;
}

/** The same students the page lists under "Waiting", for Today and the menu's number. Throws when it
 *  cannot be read, so a family who waits is never shown as nobody. */
export async function waitingForTutor(): Promise<NoTutorYet[]> {
  const db = adb();
  const grants = await must<{ user_id: string; plan_id: string; created_at: string }>(
    db
      .from("plan_grants")
      .select("user_id, plan_id, created_at")
      .in("plan_id", ["private-10", "private-20"])
      .is("revoked_at", null)
      .order("created_at")
      .limit(1000)
  );
  if (!grants.length) return [];
  const keys = [...new Set(grants.map((g) => g.user_id))];
  const [byClerk, byId] = await Promise.all([
    peopleBy("clerk_id", keys),
    peopleBy(
      "id",
      keys.filter((k) => /^[0-9a-f-]{36}$/i.test(k))
    ),
  ]);
  const found = new Map<string, NoTutorYet>();
  for (const g of grants) {
    const u = byClerk.get(g.user_id) ?? byId.get(g.user_id);
    if (u && !found.has(u.id))
      found.set(u.id, {
        id: u.id,
        name: fullName(u),
        email: u.email,
        plan: planName(g.plan_id),
        since: g.created_at,
      });
  }
  const ids = [...found.keys()];
  if (!ids.length) return [];
  const [assignments, bookings] = await Promise.all([
    must<{ tutor_user_id: string; student_user_id: string }>(
      db
        .from("tutor_assignments")
        .select("tutor_user_id, student_user_id")
        .is("ended_at", null)
        .in("student_user_id", ids)
    ),
    must<{ student_id: string; tutor_id: string | null }>(
      db
        .from("bookings")
        .select("student_id, tutor_id")
        .is("cohort_id", null)
        .neq("status", "cancelled")
        .not("tutor_id", "is", null)
        .in("student_id", ids)
    ),
  ]);
  return [...found.values()].filter((s) => !tutorIdOf(s.id, assignments, bookings));
}

export async function loadPrivate(now = Date.now()): Promise<PrivateData> {
  const db = adb();
  const [grants, extra, assignments, bookings, tutors] = await Promise.all([
    rows<{
      user_id: string;
      plan_id: string;
      created_at: string;
      revoked_at: string | null;
      hours: number | null;
    }>(
      db
        .from("plan_grants")
        .select("user_id, plan_id, created_at, revoked_at, hours")
        .in("plan_id", ["private-10", "private-20"])
        .is("revoked_at", null)
    ),
    rows<{ user_id: string; hours: number }>(
      db.from("private_hour_purchases").select("user_id, hours")
    ),
    rows<{ tutor_user_id: string; student_user_id: string }>(
      db.from("tutor_assignments").select("tutor_user_id, student_user_id").is("ended_at", null)
    ),
    rows<{
      id: string;
      student_id: string;
      tutor_id: string | null;
      scheduled_start: string;
      duration_minutes: number | null;
      status: string;
      cohort_id: string | null;
    }>(
      db
        .from("bookings")
        .select("id, student_id, tutor_id, scheduled_start, duration_minutes, status, cohort_id")
        .is("cohort_id", null)
        .neq("status", "cancelled")
        .limit(5000)
    ),
    rows<U>(
      db
        .from("users")
        .select("id, clerk_id, first_name, last_name, email, role")
        .in("role", ["tutor", "affiliate_tutor", "admin"])
    ),
  ]);
  const clerks = [...new Set(grants.map((g) => g.user_id))];
  const uuids = clerks.filter((c) => /^[0-9a-f-]{36}$/i.test(c));
  const cols = "id, clerk_id, first_name, last_name, email, role";
  const students = [
    ...(clerks.length ? await rows<U>(db.from("users").select(cols).in("clerk_id", clerks)) : []),
    ...(uuids.length ? await rows<U>(db.from("users").select(cols).in("id", uuids)) : []),
  ];
  const byClerk = new Map(students.map((u) => [u.clerk_id, u]));
  const byId = new Map(students.map((u) => [u.id, u]));
  const tutorBy = new Map(tutors.map((t) => [t.id, t]));
  const hoursOf = (g: { plan_id: string; hours: number | null }) =>
    g.hours ?? PRIVATE_PACKAGES.find((p) => p.id === g.plan_id)?.hours ?? 0;

  const list: PrivateStudent[] = [];
  const seen = new Set<string>();
  for (const g of grants) {
    const u = byClerk.get(g.user_id) ?? byId.get(g.user_id);
    if (!u || seen.has(u.id)) continue;
    seen.add(u.id);
    const mine = bookings.filter((b) => b.student_id === u.id);
    const used = mine
      .filter(
        (b) =>
          b.status === "completed" ||
          (b.status !== "scheduled" && Date.parse(b.scheduled_start) < now)
      )
      .reduce((t, b) => t + (b.duration_minutes ?? 60) / 60, 0);
    const booked = mine
      .filter((b) => b.status === "scheduled" && Date.parse(b.scheduled_start) >= now)
      .reduce((t, b) => t + (b.duration_minutes ?? 60) / 60, 0);
    const bought =
      grants.filter((x) => x.user_id === g.user_id).reduce((t, x) => t + hoursOf(x), 0) +
      extra.filter((e) => e.user_id === u.id).reduce((t, e) => t + e.hours, 0);
    const tutorId = tutorIdOf(u.id, assignments, mine);
    const next =
      mine
        .filter((b) => b.status === "scheduled" && Date.parse(b.scheduled_start) >= now)
        .map((b) => b.scheduled_start)
        .sort()[0] ?? null;
    list.push({
      id: u.id,
      name: fullName(u),
      plan: planName(g.plan_id),
      bought,
      used: Math.round(used * 10) / 10,
      booked: Math.round(booked * 10) / 10,
      left: Math.max(0, Math.round((bought - used - booked) * 10) / 10),
      tutor: tutorId ? { id: tutorId, name: fullName(tutorBy.get(tutorId)) } : null,
      next,
      since: g.created_at,
    });
  }

  const studentNames = new Map<string, string>(list.map((s) => [s.id, s.name]));
  const extraIds = [
    ...new Set(bookings.map((b) => b.student_id).filter((id) => !studentNames.has(id))),
  ];
  if (extraIds.length)
    for (const u of await rows<U>(
      db
        .from("users")
        .select("id, clerk_id, first_name, last_name, email, role")
        .in("id", extraIds.slice(0, 300))
    ))
      studentNames.set(u.id, fullName(u));

  const calendar = bookings
    .filter(
      (b) =>
        b.status === "scheduled" &&
        Date.parse(b.scheduled_start) >= now - 3_600_000 &&
        Date.parse(b.scheduled_start) <= now + 14 * 86_400_000
    )
    .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start))
    .map((b) => ({
      id: b.id,
      at: b.scheduled_start,
      minutes: b.duration_minutes ?? 60,
      tutorId: b.tutor_id,
      tutor: b.tutor_id ? fullName(tutorBy.get(b.tutor_id)) : "No tutor",
      studentId: b.student_id,
      student: studentNames.get(b.student_id) ?? "A student",
    }));

  const week = now + 7 * 86_400_000;
  return {
    students: list.filter((s) => s.tutor).sort((a, b) => a.left - b.left),
    waiting: list.filter((s) => !s.tutor),
    tutors: tutors
      .filter((t) => t.role !== "admin" || assignments.some((a) => a.tutor_user_id === t.id))
      .map((t) => ({
        id: t.id,
        name: fullName(t),
        students: assignments.filter((a) => a.tutor_user_id === t.id).length,
        thisWeek: calendar.filter((c) => c.tutorId === t.id && Date.parse(c.at) <= week).length,
      })),
    calendar,
    sold: {
      packages: grants.length,
      hours: grants.reduce((t, g) => t + hoursOf(g), 0),
      extra: extra.reduce((t, e) => t + e.hours, 0),
    },
  };
}
