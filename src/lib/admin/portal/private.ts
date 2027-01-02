import "server-only";
/*
 * Private tutoring in one place (the owners' research: "nobody can see the hours left in a package").
 * The hours are counted as the student's own Schedule counts them (src/lib/bookings): the packages in force
 * plus extra hours still paid for, less the sessions held, missed or booked. Students on a private plan with no tutor are waiting.
 */
import { NOT_ERASED } from "@/lib/account/erased";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { hoursLedger, hoursStillPaid } from "@/lib/bookings/rules";
import { sessionFrom, type BookingRecord } from "@/lib/bookings/state";
import { readAll, readAllCounted, readAllOf, readByIds } from "@/lib/db/read-all";
import { tellApart } from "./apart";
import { adb, fullName, namesApart, rows } from "./db";
import { schoolStaff } from "./school-staff";
import { must, peopleBy, type Person } from "./needs-read";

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
  const grants = await readAllCounted<{ user_id: string; plan_id: string; created_at: string }>(
    (from, to, count) =>
      db
        .from("plan_grants")
        .select("user_id, plan_id, created_at", count)
        .in("plan_id", ["private-10", "private-20"])
        .is("revoked_at", null)
        .order("created_at")
        .order("id")
        .range(from, to)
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
  for (const [id, name] of namesApart([...byClerk.values(), ...byId.values()]))
    if (found.has(id)) found.get(id)!.name = name;
  const ids = [...found.keys()];
  if (!ids.length) return [];
  const [assignments, bookings] = await Promise.all([
    readByIds(ids, (some) =>
      must<{ tutor_user_id: string; student_user_id: string }>(
        db
          .from("tutor_assignments")
          .select("tutor_user_id, student_user_id")
          .is("ended_at", null)
          .in("student_user_id", some)
      )
    ),
    // a student books up to twenty sessions, and more with extra hours
    readAllOf<{ student_id: string; tutor_id: string | null }>(ids, (some, from, to, count) =>
      db
        .from("bookings")
        .select("student_id, tutor_id", count)
        .is("cohort_id", null)
        .neq("status", "cancelled")
        .not("tutor_id", "is", null)
        .in("student_id", some)
        .order("id")
        .range(from, to)
    ),
  ]);
  return tellApart(
    [...found.values()].filter((s) => !tutorIdOf(s.id, assignments, bookings)),
    (s) => s.email
  );
}

type Grant = {
  user_id: string;
  plan_id: string;
  created_at: string;
  starts_at: string;
  expires_at: string | null;
};
type Booking = BookingRecord & {
  student_id: string;
  tutor_id: string | null;
  plan_tier: string;
  duration_minutes: number | null;
};
const tenth = (n: number) => Math.round(n * 10) / 10;

/** Throws when it cannot be read: the page says so, rather than that nobody is there. */
export async function loadPrivate(now = Date.now()): Promise<PrivateData> {
  const db = adb();
  const [grants, purchases, assignments, bookings, tutors, school] = await Promise.all([
    readAll<Grant>((f, t) =>
      db
        .from("plan_grants")
        .select("id, user_id, plan_id, created_at, starts_at, expires_at")
        .in("plan_id", ["private-10", "private-20"])
        .is("revoked_at", null)
        .order("id")
        .range(f, t)
    ),
    readAll<{ user_id: string; hours: number; amount_cents: number; refunded_cents: number }>(
      (f, t) =>
        db
          .from("private_hour_purchases")
          .select("id, user_id, hours, amount_cents, refunded_cents")
          .order("id")
          .range(f, t)
    ),
    readAll<{ tutor_user_id: string; student_user_id: string }>((f, t) =>
      db
        .from("tutor_assignments")
        .select("id, tutor_user_id, student_user_id")
        .is("ended_at", null)
        .order("id")
        .range(f, t)
    ),
    readAll<Booking>((f, t) =>
      db
        .from("bookings")
        .select(
          "id, student_id, tutor_id, plan_tier, scheduled_start, scheduled_end, duration_minutes, status, credit_forfeited, reschedule_count, zoom_join_url, created_at"
        )
        .is("cohort_id", null)
        .order("id")
        .range(f, t)
    ),
    rows<U>(
      db
        .from("users")
        .select("id, clerk_id, first_name, last_name, email, role")
        .in("role", ["tutor", "affiliate_tutor", "admin"])
        .not(...NOT_ERASED)
    ),
    schoolStaff(),
  ]);
  const extra = purchases.map((p) => ({
    user_id: p.user_id,
    hours: hoursStillPaid({
      hours: Number(p.hours) || 0,
      amountCents: Number(p.amount_cents) || 0,
      refundedCents: Number(p.refunded_cents) || 0,
    }),
  }));
  const keys = grants.map((g) => g.user_id);
  const people = (column: "id" | "clerk_id", ids: string[]) => peopleBy(column, ids);
  const [byClerk, byId] = await Promise.all([
    people("clerk_id", keys),
    people(
      "id",
      keys.filter((c) => /^[0-9a-f-]{36}$/i.test(c))
    ),
  ]);
  // ours: not a school's teacher, an outside tutor or an admin, unless they have a student here
  const ours = tutors.filter(
    (t) =>
      assignments.some((a) => a.tutor_user_id === t.id) || (t.role === "tutor" && !school.has(t.id))
  );
  const taught = new Set(bookings.map((b) => b.tutor_id));
  const tutorNames = namesApart([...ours, ...tutors.filter((t) => taught.has(t.id))]);
  const hoursOf = (plan: string) => PRIVATE_PACKAGES.find((p) => p.id === plan)?.hours ?? 0;
  /** Sessions that were not canceled: only the hours look at the others (a late one may be used up). */
  const kept = bookings.filter((b) => b.status !== "cancelled");

  const grantsOf = new Map<string, { person: Person; grants: Grant[] }>();
  for (const g of [...grants].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const person = byClerk.get(g.user_id) ?? byId.get(g.user_id);
    if (!person) continue;
    const had = grantsOf.get(person.id);
    if (had) had.grants.push(g);
    else grantsOf.set(person.id, { person, grants: [g] });
  }
  const counted = bookings.filter((b) => b.plan_tier === "private" && grantsOf.has(b.student_id));
  const outcomes = await outcomesOf(
    db,
    counted.filter((b) => Date.parse(b.scheduled_end) <= now).map((b) => b.id)
  );

  const list: PrivateStudent[] = [];
  for (const { person: u, grants: all } of grantsOf.values()) {
    const current = all.filter(
      (g) =>
        Date.parse(g.starts_at) <= now && (g.expires_at === null || Date.parse(g.expires_at) > now)
    );
    // a package that is over still shows what it was
    const packs = current.length ? current : all;
    const from = Math.min(...packs.map((g) => Date.parse(g.starts_at)));
    const hours = hoursLedger({
      bought:
        packs.reduce((t, g) => t + hoursOf(g.plan_id), 0) +
        extra.filter((e) => e.user_id === u.id).reduce((t, e) => t + e.hours, 0),
      bonusMinutes: 0,
      sessions: counted
        .filter((b) => b.student_id === u.id && Date.parse(b.scheduled_start) >= from)
        .map((b) => sessionFrom({ ...b, status: shownStatus(b.status, outcomes.get(b.id)) }, now)),
    });
    const mine = kept.filter((b) => b.student_id === u.id);
    const tutorId = tutorIdOf(u.id, assignments, mine);
    const next =
      mine
        .filter((b) => b.status === "scheduled" && Date.parse(b.scheduled_start) >= now)
        .map((b) => b.scheduled_start)
        .sort()[0] ?? null;
    list.push({
      id: u.id,
      name: fullName(u),
      plan: planName(packs.some((g) => g.plan_id === "private-20") ? "private-20" : "private-10"),
      bought: hours.total,
      used: tenth(hours.used),
      booked: tenth(hours.booked),
      left: tenth(hours.left),
      tutor: tutorId ? { id: tutorId, name: tutorNames.get(tutorId) ?? "Someone" } : null,
      next,
      since: all[0].created_at,
    });
  }

  const soon = kept
    .filter(
      (b) =>
        b.status === "scheduled" &&
        Date.parse(b.scheduled_start) >= now - 3_600_000 &&
        Date.parse(b.scheduled_start) <= now + 14 * 86_400_000
    )
    .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
  const students = await people(
    "id",
    soon.map((b) => b.student_id)
  );
  // two of one name are told apart, so a tutor is never given to the wrong one
  const names = namesApart([...[...grantsOf.values()].map((g) => g.person), ...students.values()]);
  const named = list.map((s) => ({ ...s, name: names.get(s.id) ?? s.name }));
  const calendar = soon.map((b) => {
    return {
      id: b.id,
      at: b.scheduled_start,
      minutes: b.duration_minutes ?? 60,
      tutorId: b.tutor_id,
      tutor: b.tutor_id ? (tutorNames.get(b.tutor_id) ?? "Someone") : "No tutor",
      studentId: b.student_id,
      student: names.get(b.student_id) ?? "A student",
    };
  });

  const week = now + 7 * 86_400_000;
  return {
    students: named.filter((s) => s.tutor).sort((a, b) => a.left - b.left),
    waiting: named.filter((s) => !s.tutor),
    tutors: ours
      .map((t) => ({
        id: t.id,
        name: tutorNames.get(t.id) ?? fullName(t),
        students: assignments.filter((a) => a.tutor_user_id === t.id).length,
        thisWeek: calendar.filter((c) => c.tutorId === t.id && Date.parse(c.at) <= week).length,
      }))
      .sort((a, b) => b.students - a.students || a.name.localeCompare(b.name)),
    calendar,
    sold: {
      packages: grants.length,
      hours: grants.reduce((t, g) => t + hoursOf(g.plan_id), 0),
      extra: extra.reduce((t, e) => t + e.hours, 0),
    },
  };
}
