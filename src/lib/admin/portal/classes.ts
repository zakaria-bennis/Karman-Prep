import "server-only";
/*
 * Classes (cohorts): seats, students placed by score, attendance from the tutor's marks or the live
 * classes' Zoom records, and who is at risk on the guarantee (CLASSES_MAY_MISS in offer.ts).
 */
import { NOT_ERASED } from "@/lib/account/erased";
import { centralDay } from "@/lib/dates/test-day";
import { CLASSES_MAY_MISS, MARCH_PROGRAM } from "@/lib/marketing/offer";
import { guaranteeFor, type GuaranteeStatus } from "@/lib/parent/guarantee";
import { loadScoredExams } from "@/lib/portal/exam-scores";
import { predictionOf, type ScoredExam } from "@/lib/portal/predicted";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { adb, fullName, rows } from "./db";
import { madeUp, workshopsJoined } from "@/lib/guarantee/make-up";
import { lateBuyers } from "@/lib/guarantee/late-buyers";
import { isTheirs } from "@/lib/guarantee/seats";
import { loadOfficialStarts, startStanding, type StartState } from "@/lib/guarantee/official-start";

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
  /** Finished (cohortEnded): closed, archived, completed or its SAT past. Never offered for placing. */
  ended: boolean;
  seats: number;
  filled: number;
  tutor: string | null;
  band: string | null;
  /** The SAT it ends on (YYYY-MM-DD). */
  sat: string | null;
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
  ended_at: string | null;
  archived_at: string | null;
  created_at: string;
};

export async function listClasses(now = Date.now()): Promise<ClassRow[]> {
  const db = adb();
  const [classes, members, sessions] = await Promise.all([
    rows<C>(
      db
        .from("cohorts")
        .select(
          "id, name, status, max_size, tutor_user_id, sat_date, ended_at, archived_at, created_at"
        )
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
      ended: cohortEnded(c, centralDay(now)),
      seats: c.max_size ?? MARCH_PROGRAM.paidSeats,
      filled: members.filter((m) => m.cohort_id === c.id).length,
      tutor: c.tutor_user_id ? (tutors.get(c.tutor_user_id) ?? null) : null,
      band: bandInName(c.name),
      sat: c.sat_date?.slice(0, 10) ?? null,
      startsOn: mine.map((s) => s.scheduled_start).sort()[0] ?? null,
      held: mine.filter((s) => Date.parse(s.scheduled_start) < now).length,
      total: mine.length,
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
  /** Of those, the ones made up at a workshop: they count as attended for the guarantee. */
  madeUp: number;
  risk: Risk;
  guarantee: GuaranteeStatus | null;
  /** Paid for after the first class: no guarantee to be at risk on. */
  late: boolean;
  /** The start's standing: "unknown" when it could not be read, never shown as no start. */
  start: ReturnType<typeof startStanding>;
}

export interface ClassDetail {
  row: ClassRow;
  tutorId: string | null;
  satDate: string | null;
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
  const users = ids.length
    ? await rows<{
        id: string;
        clerk_id: string;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
      }>(db.from("users").select("id, clerk_id, first_name, last_name, email").in("id", ids))
    : [];
  const clerkIds = users.map((u) => u.clerk_id);
  // the guarantee's official start (placement exam or a score report that counts), never practice
  const [starts, scores, joined, late] = await Promise.all([
    loadOfficialStarts(db, clerkIds).catch(() => null as Map<string, StartState> | null),
    loadScoredExams(db, clerkIds, "admin-class").catch(() => new Map<string, ScoredExam[]>()),
    workshopsJoined(db, ids).catch(() => null),
    lateBuyers(db, clerkIds),
  ]);
  const held = sessions.filter(
    (s) => s.status !== "cancelled" && Date.parse(s.scheduled_start) < now
  );
  // the tutor's own marks in their portal come first; Zoom's record fills in where there are none
  const marks = held.length
    ? await rows<{
        session_id: string;
        student_user_id: string;
        present: boolean;
        marked_at: string | null;
      }>(
        db
          .from("class_attendance")
          .select("session_id, student_user_id, present, marked_at")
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
    satDate: c.sat_date?.slice(0, 10) ?? null,
    setupDone: !!c.setup_completed_at,
    members: members.map((m) => {
      const u = byId.get(m.user_id);
      const email = u?.email?.toLowerCase() ?? null;
      // per class: the tutor's mark, else Zoom's list, else not known (counts as neither)
      // one held before they joined is not theirs, as on the family's page (guarantee/seats.ts)
      const theirs = recorded.filter((s) =>
        isTheirs(
          { joinedAt: m.joined_at },
          s.scheduled_start,
          marks.find((x) => x.session_id === s.id && x.student_user_id === m.user_id)?.marked_at
        )
      );
      const was = theirs.map((s) => {
        const mark = marked.get(s.id)?.get(m.user_id);
        if (mark !== undefined) return mark;
        if (!Array.isArray(s.zoom_attended_emails) || !email) return null;
        return s.zoom_attended_emails.some((e) => e.toLowerCase() === email);
      });
      const attended = theirs.length ? was.filter((w) => w === true).length : null;
      const gone = theirs.filter((_, i) => was[i] === false).map((s) => s.scheduled_start);
      const missed = theirs.length ? gone.length : null;
      const before = (at: string) =>
        !c.sat_date || centralDay(new Date(at)) <= c.sat_date.slice(0, 10);
      const made = madeUp(gone, (joined?.get(m.user_id) ?? []).filter(before)).size;
      const predicted = predictionOf((u && scores.get(u.clerk_id)) ?? [], now).now;
      return {
        id: m.user_id,
        name: fullName(u),
        email: u?.email ?? null,
        joinedAt: m.joined_at,
        predicted,
        attended,
        missed,
        madeUp: made,
        risk: attendanceRisk(missed === null ? null : missed - made),
        late: !!u && late.has(u.clerk_id),
        guarantee: guaranteeFor(
          "cohort",
          (u && starts?.get(u.clerk_id)?.start?.score) ?? null,
          predicted
        ),
        start: startStanding(u ? starts?.get(u.clerk_id) : undefined),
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
        .not(...NOT_ERASED)
        .order("first_name")
    )
  ).map((t) => ({ id: t.id, name: fullName(t) }));
}

/** The official SAT dates still ahead, soonest first: the only dates a new class can prepare for. */
export async function satDatesAhead(now = Date.now()): Promise<string[]> {
  return (
    await rows<{ test_date: string }>(
      adb()
        .from("sat_dates")
        .select("test_date")
        // after today in Central (src/lib/dates/test-day.ts): the test day itself is not offered
        .gt("test_date", centralDay(now))
        .order("test_date")
        .limit(20)
    )
  ).map((d) => d.test_date);
}
