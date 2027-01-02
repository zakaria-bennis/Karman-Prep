import "server-only";
/*
 * What the admin's Tutor pay page shows: every Karman tutor with their rate, and each one's sessions
 * of the last 120 days with where their pay stands. The caller has checked the admin role
 * (adminPage). The rules are in ./rules.ts.
 */
import { adb, fullName, namesApart, rows } from "@/lib/admin/portal/db";
import { readAll, readByIds } from "@/lib/db/read-all";
import { payStateOf, payTotals, type PayState, type PayTotals } from "./rules";
import { payNeedsApproval } from "./setting";

const WINDOW_DAYS = 120;

export interface PaySession {
  id: string;
  kind: "private" | "class";
  /** The student of a Private session, or the class's name. */
  who: string;
  at: string;
  hours: number | null;
  amount: number | null;
  state: PayState;
  /** The student didn't come (./missed.ts). */
  missed: boolean;
}

export interface PayTutor {
  id: string;
  name: string;
  /** Dollars an hour, or null when none is set. */
  rate: number | null;
  /** Whether the tutor has set up their bank with Stripe (Pay out needs it). */
  bank: boolean;
  totals: PayTotals;
  sessions: PaySession[];
}

export interface TutorPay {
  /** The admin's setting: pay waits for his approval. */
  needsApproval: boolean;
  tutors: PayTutor[];
  totals: PayTotals;
}

type SessionRow = {
  id: string;
  tutor_id: string;
  cohort_id: string | null;
  scheduled_start: string;
  status: string;
  payout_status: string | null;
  payout_amount: number | string | null;
  tutor_hours: number | string | null;
  pay_approved_at: string | null;
  pay_held_at: string | null;
};

const num = (v: number | string | null) => (v === null ? null : Number(v));

export async function loadTutorPay(now = Date.now()): Promise<TutorPay> {
  const db = adb();
  const since = new Date(now - WINDOW_DAYS * 86_400_000).toISOString();
  const [needsApproval, tutors, sessions] = await Promise.all([
    payNeedsApproval(),
    rows<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
      hourly_rate: number | string | null;
      stripe_payouts_enabled: boolean | null;
    }>(
      db
        .from("users")
        .select("id, first_name, last_name, email, hourly_rate, stripe_payouts_enabled")
        .eq("role", "tutor")
        .order("first_name")
    ),
    readAll<SessionRow>((f, t) =>
      db
        .from("sessions")
        .select(
          "id, tutor_id, cohort_id, scheduled_start, status, payout_status, payout_amount, tutor_hours, pay_approved_at, pay_held_at"
        )
        // an older one that has not been paid out stays: it still waits on someone
        .or(`scheduled_start.gte.${since},payout_status.eq.pending`)
        .lte("scheduled_start", new Date(now).toISOString())
        .neq("status", "cancelled")
        .order("scheduled_start", { ascending: false })
        .order("id")
        .range(f, t)
    ).catch(() => [] as SessionRow[]),
  ]);

  const privateIds = sessions.filter((s) => !s.cohort_id).map((s) => s.id);
  const cohortIds = [...new Set(sessions.map((s) => s.cohort_id).filter((c): c is string => !!c))];
  const [bookings, cohorts] = await Promise.all([
    readByIds(privateIds, (part) =>
      rows<{
        session_id: string;
        student: {
          id: string;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
        } | null;
      }>(
        db
          .from("bookings")
          .select(
            "session_id, student:users!bookings_student_id_fkey(id, first_name, last_name, email)"
          )
          .in("session_id", part)
      )
    ),
    cohortIds.length
      ? rows<{ id: string; name: string }>(
          db.from("cohorts").select("id, name").in("id", cohortIds)
        )
      : Promise.resolve([]),
  ]);
  const students = namesApart(bookings.flatMap((b) => b.student ?? []));
  const names = namesApart(tutors);
  const studentOf = new Map(
    bookings.map((b) => [b.session_id, students.get(b.student?.id ?? "") ?? fullName(b.student)])
  );
  const classOf = new Map(cohorts.map((c) => [c.id, c.name]));

  const out: PayTutor[] = tutors.map((t) => {
    const mine: PaySession[] = sessions
      .filter((s) => s.tutor_id === t.id)
      .map((s) => ({
        id: s.id,
        kind: s.cohort_id ? ("class" as const) : ("private" as const),
        who: s.cohort_id
          ? (classOf.get(s.cohort_id) ?? "Class")
          : (studentOf.get(s.id) ?? "Private session"),
        at: s.scheduled_start,
        hours: num(s.tutor_hours),
        amount: num(s.payout_amount),
        state: payStateOf(s, needsApproval),
        missed: s.status === "no_show",
      }))
      // only sessions with a pay record: a class, or a Private session whose status has not gone
      // out, has nothing to approve or pay
      .filter((s) => s.state !== "none");
    return {
      id: t.id,
      name: names.get(t.id) ?? fullName(t),
      rate: num(t.hourly_rate),
      bank: !!t.stripe_payouts_enabled,
      totals: payTotals(mine),
      sessions: mine,
    };
  });
  // the ones with pay waiting on him first, then by name
  out.sort((a, b) => b.totals.waiting - a.totals.waiting || a.name.localeCompare(b.name));
  return { needsApproval, tutors: out, totals: payTotals(out.flatMap((t) => t.sessions)) };
}
