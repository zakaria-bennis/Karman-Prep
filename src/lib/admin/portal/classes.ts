import "server-only";
/*
 * Classes (cohorts): seats, students placed by score, attendance from the tutor's marks or the live
 * classes' Zoom records, and who is at risk on the guarantee (CLASSES_MAY_MISS in offer.ts).
 */
import { CLASSES_MAY_MISS, MARCH_PROGRAM } from "@/lib/marketing/offer";
import { guaranteeFor, type GuaranteeStatus } from "@/lib/parent/guarantee";
import { predictedScore } from "@/lib/progress-glance/levels";
import { loadScoreHistory } from "@/lib/progress-glance/server";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { adb, fullName, rows } from "./db";

export type Risk = "fine" | "watch" | "lost" | "unknown";

/** Where a student stands on attendance: lost past what they may miss (CLASSES_MAY_MISS), watch
 *  once they have missed all of it. */
export function attendanceRisk(missed: number | null): Risk {
  if (missed === null) return "unknown";
  if (missed > CLASSES_MAY_MISS) return "lost";
  if (missed >= CLASSES_MAY_MISS) return "watch";
  return "fine";
}

/** The score band a start belongs in: MARCH_PROGRAM.scoreBands ("1000 to 1200", ...). */
export function bandOf(score: number | null): string | null {
  if (score === null) return null;
  for (const band of MARCH_PROGRAM.scoreBands) {
    const [lo, hi] = band.split(" to ").map(Number);
    if (score >= lo && score < hi) return band;
  }
  return score >= 1400 ? MARCH_PROGRAM.scoreBands.at(-1)! : MARCH_PROGRAM.scoreBands[0];
}

/** A class's band read from its name ("Fall Cohort 1200 to 1400"), if it has one. */
export function bandInName(name: string): string | null {
  return MARCH_PROGRAM.scoreBands.find((b) => name.includes(b)) ?? null;
}

export interface ClassRow {
  id: string;
  name: string;
  status: string;
  archived: boolean;
  seats: number;
  filled: number;
  tutor: string | null;
  band: string | null;
  startsOn: string | null;
  held: number;
  total: number;
}

type C = {
  id: string;
  name: string;
  status: string;
  max_size: number | null;
  tutor_user_id: string | null;
  sat_date: string | null;
  archived_at: string | null;
  created_at: string;
};

export async function listClasses(now = Date.now()): Promise<ClassRow[]> {
  const db = adb();
  const [classes, members, sessions] = await Promise.all([
    rows<C>(
      db
        .from("cohorts")
        .select("id, name, status, max_size, tutor_user_id, sat_date, archived_at, created_at")
        .order("created_at", { ascending: false })
    ),
    rows<{ cohort_id: string }>(db.from("cohort_members").select("cohort_id").is("left_at", null)),
    rows<{ cohort_id: string; scheduled_start: string; status: string }>(
      db.from("sessions").select("cohort_id, scheduled_start, status").not("cohort_id", "is", null)
    ),
  ]);
  const tutorIds = [
    ...new Set(classes.map((c) => c.tutor_user_id).filter((x): x is string => !!x)),
  ];
  const tutors = new Map(
    (tutorIds.length
      ? await rows<{
          id: string;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
        }>(db.from("users").select("id, first_name, last_name, email").in("id", tutorIds))
      : []
    ).map((t) => [t.id, fullName(t)])
  );
  return classes.map((c) => {
    const mine = sessions.filter((s) => s.cohort_id === c.id && s.status !== "cancelled");
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      archived: !!c.archived_at,
      seats: c.max_size ?? MARCH_PROGRAM.paidSeats,
      filled: members.filter((m) => m.cohort_id === c.id).length,
      tutor: c.tutor_user_id ? (tutors.get(c.tutor_user_id) ?? null) : null,
      band: bandInName(c.name),
      startsOn: mine.map((s) => s.scheduled_start).sort()[0] ?? null,
      held: mine.filter((s) => Date.parse(s.scheduled_start) < now).length,
      total: mine.length,
    };
  });
}

export interface ToPlace {
  id: string;
  who: string;
  parent: string | null;
  startScore: number | null;
  band: string | null;
  paidAt: string | null;
  userId: string | null;
  payment: string | null;
}

/** Cohort students waiting for a class: paid seat reservations not yet placed, with the band their
 *  starting score points to, then Cohort plans with no reservation behind them (a signed-in
 *  checkout, an admin grant) whose student is in no class that is still running. Nothing places a
 *  Cohort student by itself: the founder does, from here. */
export async function seatsToPlace(): Promise<ToPlace[]> {
  const [seats, grants] = await Promise.all([paidSeatsToPlace(), grantsToPlace()]);
  return [...seats, ...grants];
}

async function paidSeatsToPlace(): Promise<ToPlace[]> {
  const db = adb();
  const res = await rows<{
    id: string;
    student_first_name: string | null;
    parent_name: string | null;
    parent_email: string | null;
    start_score: number | null;
    paid_at: string | null;
    clerk_user_id: string | null;
    payment_option: string | null;
  }>(
    db
      .from("seat_reservations")
      .select(
        "id, student_first_name, parent_name, parent_email, start_score, paid_at, clerk_user_id, payment_option"
      )
      .eq("status", "paid")
      .order("paid_at")
  );
  const clerks = res.map((r) => r.clerk_user_id).filter((x): x is string => !!x);
  const users = new Map(
    (clerks.length
      ? await rows<{
          id: string;
          clerk_id: string;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
        }>(
          db
            .from("users")
            .select("id, clerk_id, first_name, last_name, email")
            .in("clerk_id", clerks)
        )
      : []
    ).map((u) => [u.clerk_id, u])
  );
  return res.map((r) => {
    const u = r.clerk_user_id ? users.get(r.clerk_user_id) : undefined;
    return {
      id: r.id,
      who: u ? fullName(u) : (r.student_first_name ?? "A student"),
      parent: r.parent_name ?? r.parent_email,
      startScore: r.start_score,
      band: bandOf(r.start_score),
      paidAt: r.paid_at,
      userId: u?.id ?? null,
      payment: r.payment_option,
    };
  });
}

/** Cohort plans in force with no seat reservation and no class still running. */
async function grantsToPlace(now = new Date()): Promise<ToPlace[]> {
  const db = adb();
  const [grants, seats] = await Promise.all([
    rows<{ id: string; user_id: string; source: string; created_at: string }>(
      db
        .from("plan_grants")
        .select("id, user_id, source, created_at")
        .eq("plan_id", "cohort")
        .is("revoked_at", null)
        .order("created_at")
    ),
    // a reserved seat is listed (paid) or placed (placed) by its reservation
    rows<{ clerk_user_id: string | null }>(
      db
        .from("seat_reservations")
        .select("clerk_user_id")
        .in("status", ["paid", "clearing", "placed"])
        .not("clerk_user_id", "is", null)
    ),
  ]);
  const reserved = new Set(seats.map((s) => s.clerk_user_id));
  const first = new Map<string, (typeof grants)[number]>();
  for (const g of grants)
    if (!reserved.has(g.user_id) && !first.has(g.user_id)) first.set(g.user_id, g);
  if (!first.size) return [];
  const users = await rows<{
    id: string;
    clerk_id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    sat_test_date: string | null;
  }>(
    db
      .from("users")
      .select("id, clerk_id, first_name, last_name, email, sat_test_date")
      .in("clerk_id", [...first.keys()])
  );
  // a purchase counts until the SAT date on the profile (purchase-access.ts)
  const open = users.filter((u) =>
    isPurchaseAccessOpen(u.sat_test_date?.slice(0, 10) ?? null, now)
  );
  if (!open.length) return [];
  const members = await rows<{ user_id: string; cohort: unknown }>(
    db
      .from("cohort_members")
      .select(
        "user_id, cohort:cohorts!cohort_members_cohort_id_fkey (status, sat_date, ended_at, archived_at)"
      )
      .in(
        "user_id",
        open.map((u) => u.id)
      )
      .is("left_at", null)
  );
  const today = now.toISOString().slice(0, 10);
  const placed = new Set(
    members
      .filter((m) => {
        const c = (Array.isArray(m.cohort) ? m.cohort[0] : m.cohort) as
          | Parameters<typeof cohortEnded>[0]
          | null;
        return !c || !cohortEnded(c, today);
      })
      .map((m) => m.user_id)
  );
  return open
    .filter((u) => !placed.has(u.id))
    .map((u) => {
      const g = first.get(u.clerk_id)!;
      return {
        id: `grant:${g.id}`,
        who: fullName(u),
        parent: null,
        startScore: null,
        band: null,
        paidAt: g.source === "purchase" ? g.created_at : null,
        userId: u.id,
        payment: g.source,
      };
    });
}

export interface ClassMember {
  id: string;
  name: string;
  email: string | null;
  joinedAt: string;
  predicted: number | null;
  attended: number | null;
  missed: number | null;
  risk: Risk;
  guarantee: GuaranteeStatus | null;
}

export interface ClassDetail {
  row: ClassRow;
  tutorId: string | null;
  setupDone: boolean;
  members: ClassMember[];
  sessions: Array<{ id: string; at: string; status: string; present: number | null }>;
  homework: Array<{ id: string; title: string; due: string | null }>;
}

export async function loadClass(id: string, now = Date.now()): Promise<ClassDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = adb();
  const [c] = await rows<C & { setup_completed_at: string | null }>(
    db.from("cohorts").select("*").eq("id", id).limit(1)
  );
  if (!c) return null;
  const [all, members, sessions, homework] = await Promise.all([
    listClasses(now),
    rows<{ user_id: string; joined_at: string }>(
      db.from("cohort_members").select("user_id, joined_at").eq("cohort_id", id).is("left_at", null)
    ),
    rows<{
      id: string;
      scheduled_start: string;
      status: string;
      zoom_attended_emails: string[] | null;
    }>(
      db
        .from("sessions")
        .select("id, scheduled_start, status, zoom_attended_emails")
        .eq("cohort_id", id)
        .order("scheduled_start")
    ),
    rows<{ id: string; title: string; due_at: string | null }>(
      db
        .from("cohort_homework")
        .select("id, title, due_at")
        .eq("cohort_id", id)
        .order("due_at", { ascending: false })
        .limit(20)
    ),
  ]);
  const ids = members.map((m) => m.user_id);
  const [users, scores, official] = await Promise.all([
    ids.length
      ? rows<{
          id: string;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
        }>(db.from("users").select("id, first_name, last_name, email").in("id", ids))
      : Promise.resolve([]),
    loadScoreHistory(ids, db).catch(
      () => new Map<string, { takenAt: string; low: number; high: number }[]>()
    ),
    ids.length
      ? rows<{ student_user_id: string; total: number; test_date: string }>(
          db
            .from("official_sat_scores")
            .select("student_user_id, total, test_date")
            .in("student_user_id", ids)
            .order("test_date")
        )
      : Promise.resolve([]),
  ]);
  const held = sessions.filter(
    (s) => s.status !== "cancelled" && Date.parse(s.scheduled_start) < now
  );
  // the tutor's own marks in their portal come first; Zoom's record fills in where there are none
  const marks = held.length
    ? await rows<{ session_id: string; student_user_id: string; present: boolean }>(
        db
          .from("class_attendance")
          .select("session_id, student_user_id, present")
          .in(
            "session_id",
            held.map((s) => s.id)
          )
      )
    : [];
  const marked = new Map<string, Map<string, boolean>>();
  for (const m of marks) {
    if (!marked.has(m.session_id)) marked.set(m.session_id, new Map());
    marked.get(m.session_id)!.set(m.student_user_id, m.present);
  }
  const recorded = held.filter((s) => marked.has(s.id) || Array.isArray(s.zoom_attended_emails));
  const byId = new Map(users.map((u) => [u.id, u]));
  const row = all.find((r) => r.id === id)!;
  return {
    row,
    tutorId: c.tutor_user_id,
    setupDone: !!c.setup_completed_at,
    members: members.map((m) => {
      const u = byId.get(m.user_id);
      const email = u?.email?.toLowerCase() ?? null;
      // per class: the tutor's mark, else Zoom's list, else not known (counts as neither)
      const was = recorded.map((s) => {
        const mark = marked.get(s.id)?.get(m.user_id);
        if (mark !== undefined) return mark;
        if (!Array.isArray(s.zoom_attended_emails) || !email) return null;
        return s.zoom_attended_emails.some((e) => e.toLowerCase() === email);
      });
      const attended = recorded.length ? was.filter((w) => w === true).length : null;
      const missed = recorded.length ? was.filter((w) => w === false).length : null;
      const history = (scores.get(m.user_id) ?? []).map((s) => ({
        score: predictedScore(s.low, s.high),
      }));
      const off = official
        .filter((o) => o.student_user_id === m.user_id)
        .map((o) => ({ score: o.total }));
      return {
        id: m.user_id,
        name: fullName(u),
        email: u?.email ?? null,
        joinedAt: m.joined_at,
        predicted: history.at(-1)?.score ?? null,
        attended,
        missed,
        risk: attendanceRisk(missed),
        guarantee: guaranteeFor("cohort", off.length ? off : history),
      };
    }),
    sessions: sessions.map((s) => ({
      id: s.id,
      at: s.scheduled_start,
      status: s.status,
      present: marked.has(s.id)
        ? [...marked.get(s.id)!.values()].filter(Boolean).length
        : Array.isArray(s.zoom_attended_emails)
          ? s.zoom_attended_emails.length
          : null,
    })),
    homework: homework.map((h) => ({ id: h.id, title: h.title, due: h.due_at })),
  };
}

/** Tutors who can teach a class. */
export async function tutorsList(): Promise<Array<{ id: string; name: string }>> {
  return (
    await rows<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
    }>(
      adb()
        .from("users")
        .select("id, first_name, last_name, email")
        .in("role", ["tutor", "admin"])
        .order("first_name")
    )
  ).map((t) => ({ id: t.id, name: fullName(t) }));
}

/** The official SAT dates still ahead, soonest first: the only dates a new class can prepare for. */
export async function satDatesAhead(now = Date.now()): Promise<string[]> {
  const today = new Date(now).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  return (
    await rows<{ test_date: string }>(
      adb()
        .from("sat_dates")
        .select("test_date")
        .gte("test_date", today)
        .order("test_date")
        .limit(20)
    )
  ).map((d) => d.test_date);
}
