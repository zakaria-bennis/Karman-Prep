// Pay for Cohort classes: one record for each class held, for the tutor on its sessions row, at their rate of that
// day, for its planned length (./class-rules.ts says which). Made when the attendance is saved, and every hour for
// the ones marked before they ended or missed by a failure (tutor-portal/zoom-hour.ts). From there it is paid as a
// Private session is. The weekly live session (tier "group") and the workshops are not in it. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll, readByIds } from "@/lib/db/read-all";
import { createAdminClient } from "@/lib/supabase/server";
import { attendanceOf } from "@/lib/tutor-portal/attendance-of";
import {
  classMoney,
  classPayOf,
  NO_CLASS_PAY,
  rateAt,
  roleAt,
  type NoClassPay,
  type TutorChange,
} from "./class-rules";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Row = {
  id: string;
  tutor_id: string;
  cohort_id: string;
  scheduled_start: string;
  scheduled_end: string;
  duration_minutes: number | null;
  status: string;
  held_at: string | null;
  cohort: { name: string; tier: string };
};
const COLUMNS =
  "id, tutor_id, cohort_id, scheduled_start, scheduled_end, duration_minutes, status, held_at, cohort:cohorts!inner(name, tier)";
/** Postgres: a unique key refused it. */
const TAKEN = "23505";

/** From when classes are paid. Never throws; null when it cannot be read, and then none is paid. */
export async function classesFrom(): Promise<string | null> {
  try {
    const { data, error } = await db()
      .from("tutor_pay_settings")
      .select("classes_from")
      .eq("id", true)
      .maybeSingle();
    return error ? null : ((data as { classes_from?: string } | null)?.classes_from ?? null);
  } catch {
    return null;
  }
}

/** Each class with whether it is paid, and the rate of its day. Throws when it cannot be read. */
async function judged(classes: readonly Row[], now: number) {
  const d = db();
  const tutors = [...new Set(classes.map((c) => c.tutor_id))];
  const of = <T>(table: string, columns: string, key: string, order: string) =>
    readByIds(tutors, (some) =>
      readAll<T>((a, b) =>
        d.from(table).select(columns).in(key, some).order(order).range(a, b).returns<T[]>()
      )
    );
  const [from, marks, people, changes, staff] = await Promise.all([
    classesFrom(),
    attendanceOf(classes.map((c) => c.id)),
    of<{ id: string; role: string | null; hourly_rate: number | string | null }>(
      "users",
      "id, role, hourly_rate",
      "id",
      "id"
    ),
    of<TutorChange & { tutor_user_id: string }>(
      "tutor_rate_changes",
      "tutor_user_id, was, role_was, changed_at",
      "tutor_user_id",
      "id"
    ),
    of<{ user_id: string }>("school_members", "user_id", "user_id", "user_id"),
  ]);
  const marked = new Set(marks.map((m) => m.session_id));
  const who = new Map(people.map((p) => [p.id, p]));
  const school = new Set(staff.map((s) => s.user_id));
  return classes.map((c) => {
    const tutor = who.get(c.tutor_id);
    const theirs = changes.filter((r) => r.tutor_user_id === c.tutor_id);
    const rate = rateAt(tutor?.hourly_rate ?? null, theirs, c.scheduled_start);
    const verdict = classPayOf(
      {
        status: c.status,
        start: c.scheduled_start,
        end: c.scheduled_end,
        marked: !!c.held_at || marked.has(c.id),
        role: roleAt(tutor?.role ?? null, theirs, c.scheduled_start),
        school: school.has(c.tutor_id),
        rate,
        from,
      },
      now
    );
    return { c, rate, verdict };
  });
}

/** Makes the pay of every class that has none and was held: these ones, or all of them. Asking again is safe.
 *  Answers how many were made. Throws when they could not be read; one that fails leaves the others. */
export async function payClasses(ids?: readonly string[], now = Date.now()): Promise<number> {
  const from = await classesFrom();
  if (!from) throw new Error("when class pay begins could not be read");
  const d = db();
  const waiting = await readAll<Row>((a, b) => {
    const q = d
      .from("sessions")
      .select(COLUMNS)
      .not("cohort_id", "is", null)
      .eq("cohort.tier", "small_group")
      .eq("payout_status", "not_eligible")
      .neq("status", "cancelled")
      .gte("scheduled_start", from)
      .lte("scheduled_end", new Date(now).toISOString());
    return (ids ? q.in("id", [...ids]) : q).order("id").range(a, b).returns<Row[]>();
  });
  if (!waiting.length) return 0;
  let made = 0;
  for (const { c, rate, verdict } of await judged(waiting, now)) {
    if (verdict !== "pay" || rate === null) continue;
    const minutes =
      c.duration_minutes ?? (Date.parse(c.scheduled_end) - Date.parse(c.scheduled_start)) / 60_000;
    const pay = classMoney(minutes, rate);
    const { data, error } = await d
      .from("sessions")
      .update({
        tutor_hours: pay.hours,
        payout_amount: pay.amount,
        payout_status: "pending",
      })
      .eq("id", c.id)
      // one at a time: the second finds the record made. The tutor and the hour are those it was priced for.
      .eq("payout_status", "not_eligible")
      .eq("tutor_id", c.tutor_id)
      .eq("scheduled_start", c.scheduled_start)
      .neq("status", "cancelled")
      .select("id");
    if (error) {
      // the same class was on the calendar twice, and is paid (sessions_class_paid_once)
      if (error.code !== TAKEN) console.error("[tutor-pay] a class was not paid:", error.message);
    } else made += data?.length ?? 0;
  }
  return made;
}

/** The hourly look. Never throws. */
export async function payClassesHour(now = Date.now()): Promise<number> {
  try {
    return await payClasses(undefined, now);
  } catch (e) {
    console.error("[tutor-pay] the classes held were not read:", (e as Error).message);
    return 0;
  }
}

export interface UnpaidClass {
  id: string;
  name: string;
  tutorId: string;
  at: string;
  why: string;
}

/** Every class of these days that is over and has no pay, with the reason, the newest first. Throws when it cannot
 *  be read. */
export async function unpaidClasses(since: string, now = Date.now()): Promise<UnpaidClass[]> {
  const d = db();
  const rows = await readAll<Row & { payout_status: string }>((a, b) =>
    d
      .from("sessions")
      .select(`${COLUMNS}, payout_status`)
      .not("cohort_id", "is", null)
      .eq("cohort.tier", "small_group")
      .gte("scheduled_start", since)
      .lte("scheduled_end", new Date(now).toISOString())
      .order("scheduled_start", { ascending: false })
      .order("id")
      .range(a, b)
      .returns<(Row & { payout_status: string })[]>()
  );
  const key = (c: Row) => `${c.cohort_id} ${Date.parse(c.scheduled_start)}`;
  const inPay = new Set(rows.filter((c) => c.payout_status !== "not_eligible").map(key));
  const without = rows.filter((c) => c.payout_status === "not_eligible");
  return (await judged(without, now)).map(({ c, verdict }) => ({
    id: c.id,
    name: c.cohort.name,
    tutorId: c.tutor_id,
    at: c.scheduled_start,
    why:
      verdict && verdict !== "pay"
        ? NO_CLASS_PAY[verdict satisfies NoClassPay]
        : inPay.has(key(c))
          ? "On the calendar twice, paid once"
          : "In pay within the hour",
  }));
}
