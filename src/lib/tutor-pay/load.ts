import "server-only";
/*
 * What the admin's Tutor pay page shows: every Karman tutor with their rate, and each one's sessions
 * of the last 120 days with where their pay stands. The caller has checked the admin role
 * (adminPage). The rules are in ./rules.ts. Throws when it cannot be read, so pay that waits never reads as
 * nothing to pay.
 */
import { adb, fullName } from "@/lib/admin/portal/db";
import { must } from "@/lib/admin/portal/needs-read";
import { readAll, readByIds } from "@/lib/db/read-all";
import {
  payStateOf,
  payTotals,
  rateOf,
  workshopName,
  type HeldFor,
  type PayState,
  type PayTotals,
} from "./rules";
import { attendanceOf } from "@/lib/tutor-portal/attendance-of";
import { unpaidClasses, type UnpaidClass } from "./classes";
import { allSchoolStaff } from "./school-staff";
import { payNeedsApproval } from "./setting";
import { unpaidWorkshops } from "./workshops";

const WINDOW_DAYS = 120;

export interface PaySession {
  id: string;
  kind: "private" | "class" | "workshop";
  /** The student of a Private session, the class's name, or the workshop's topic. */
  who: string;
  at: string;
  hours: number | null;
  amount: number | null;
  /** Dollars an hour the amount was made at. */
  rate: number | null;
  state: PayState;
  /** Why the site holds it by itself. Null when it is not held, or the admin holds it by hand. */
  heldFor: HeldFor | null;
  /** The student didn't come (./missed.ts). */
  missed: boolean;
  /** A class that was held and nobody came to. */
  nobody: boolean;
}

export interface PayTutor {
  id: string;
  name: string;
  /** Dollars an hour, or null when none is set. */
  rate: number | null;
  /** Whether the tutor has set up their bank with Stripe (Pay out needs it). */
  bank: boolean;
  /** On a school's staff too: the site pays them nothing (./school-staff.ts). */
  school: boolean;
  /** No longer a tutor, and there is pay of theirs: they cannot open Pay out. */
  left: boolean;
  totals: PayTotals;
  sessions: PaySession[];
}

export interface TutorPay {
  /** The admin's setting: pay waits for his approval. */
  needsApproval: boolean;
  tutors: PayTutor[];
  /** Classes and workshops that are over and have no pay, and why. Null when they could not be read. */
  unpaid: UnpaidClass[] | null;
  totals: PayTotals;
}

type SessionRow = {
  id: string;
  tutor_id: string;
  cohort_id: string | null;
  /** The workshop it is the pay of. */
  workshop: { title: string } | null;
  scheduled_start: string;
  duration_minutes: number | null;
  status: string;
  payout_status: string | null;
  payout_amount: number | string | null;
  tutor_hours: number | string | null;
  pay_approved_at: string | null;
  pay_held_at: string | null;
  pay_held_for: HeldFor | null;
};

type Person = {
  id: string;
  role: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  hourly_rate: number | string | null;
  stripe_payouts_enabled: boolean | null;
};
const PERSON = "id, role, first_name, last_name, email, hourly_rate, stripe_payouts_enabled";

const num = (v: number | string | null) => (v === null ? null : Number(v));

export async function loadTutorPay(now = Date.now()): Promise<TutorPay> {
  const db = adb();
  const since = new Date(now - WINDOW_DAYS * 86_400_000).toISOString();
  const [needsApproval, tutors, sessions, unpaid, staff] = await Promise.all([
    payNeedsApproval(),
    must<Person>(db.from("users").select(PERSON).eq("role", "tutor").order("first_name")),
    readAll<SessionRow>((f, t) =>
      db
        .from("sessions")
        .select(
          "id, tutor_id, cohort_id, workshop:live_events (title), scheduled_start, duration_minutes, status, payout_status, payout_amount, tutor_hours, pay_approved_at, pay_held_at, pay_held_for"
        )
        // an older one that has not been paid out stays: it still waits on someone
        .or(`scheduled_start.gte.${since},payout_status.eq.pending`)
        .lte("scheduled_start", new Date(now).toISOString())
        .order("scheduled_start", { ascending: false })
        .order("id")
        .range(f, t)
        .returns<SessionRow[]>()
    ),
    Promise.all([unpaidClasses(since, now), unpaidWorkshops(since, now)])
      .then((all) => all.flat().sort((a, b) => Date.parse(b.at) - Date.parse(a.at)))
      .catch((e: unknown) => {
        console.error("[tutor-pay] the classes and workshops without pay were not read:", e);
        return null;
      }),
    allSchoolStaff(),
  ]);

  const privateIds = sessions.filter((s) => !s.cohort_id && !s.workshop).map((s) => s.id);
  const cohortIds = [...new Set(sessions.map((s) => s.cohort_id).filter((c): c is string => !!c))];
  const inPay = sessions.filter((s) => payStateOf(s, needsApproval) !== "none");
  const classIds = inPay.filter((s) => s.cohort_id).map((s) => s.id);
  const others = [...new Set(inPay.map((s) => s.tutor_id))].filter(
    (id) => !tutors.some((t) => t.id === id)
  );
  const [bookings, cohorts, marks, former] = await Promise.all([
    readByIds(privateIds, (part) =>
      must<{
        session_id: string;
        student: {
          first_name: string | null;
          last_name: string | null;
          email: string | null;
        } | null;
      }>(
        db
          .from("bookings")
          .select(
            "session_id, student:users!bookings_student_id_fkey(first_name, last_name, email)"
          )
          .in("session_id", part)
      )
    ),
    readByIds(cohortIds, (part) =>
      must<{ id: string; name: string }>(db.from("cohorts").select("id, name").in("id", part))
    ),
    attendanceOf(classIds),
    readByIds(others, (part) => must<Person>(db.from("users").select(PERSON).in("id", part))),
  ]);
  const studentOf = new Map(bookings.map((b) => [b.session_id, fullName(b.student)]));
  const classOf = new Map(cohorts.map((c) => [c.id, c.name]));

  const came = new Set(marks.filter((m) => m.present).map((m) => m.session_id));
  // an admin's own Private sessions are not in this list; a class or a workshop is only ever paid to a tutor
  const left = former.filter(
    (p) =>
      p.role !== "admin" || inPay.some((s) => s.tutor_id === p.id && (s.cohort_id || s.workshop))
  );

  const out: PayTutor[] = [...tutors, ...left].map((t) => {
    const mine: PaySession[] = sessions
      .filter((s) => s.tutor_id === t.id)
      .map(
        (s): PaySession => ({
          id: s.id,
          kind: s.workshop ? "workshop" : s.cohort_id ? "class" : "private",
          who: s.cohort_id
            ? (classOf.get(s.cohort_id) ?? "Class")
            : s.workshop
              ? workshopName(s.workshop.title)
              : (studentOf.get(s.id) ?? "Private session"),
          at: s.scheduled_start,
          hours: num(s.tutor_hours),
          amount: num(s.payout_amount),
          // a class and a workshop are paid by the minute; Private pay by its hours, which are whole quarters
          rate: rateOf({
            amount: num(s.payout_amount),
            minutes:
              ((s.cohort_id || s.workshop) && s.duration_minutes) ||
              Number(s.tutor_hours ?? 0) * 60,
            now: num(t.hourly_rate),
          }),
          state: payStateOf(s, needsApproval),
          heldFor: payStateOf(s, needsApproval) === "held" ? (s.pay_held_for ?? null) : null,
          missed: s.status === "no_show",
          nobody: !!s.cohort_id && !came.has(s.id),
        })
      )
      // only sessions with a pay record: a Private session whose status has not gone out has nothing to approve
      // or pay, and the classes that have none are said for themselves (`unpaid`)
      .filter((s) => s.state !== "none");
    return {
      id: t.id,
      name: fullName(t),
      rate: num(t.hourly_rate),
      bank: !!t.stripe_payouts_enabled,
      school: staff.has(t.id),
      left: t.role !== "tutor" && t.role !== "admin",
      totals: payTotals(mine),
      sessions: mine,
    };
  });
  // the ones with pay waiting on him first, then by name
  out.sort((a, b) => b.totals.waiting - a.totals.waiting || a.name.localeCompare(b.name));
  return { needsApproval, tutors: out, unpaid, totals: payTotals(out.flatMap((t) => t.sessions)) };
}
