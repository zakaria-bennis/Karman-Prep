import "server-only";
/* One person's sessions for their page: the ones to come, nearest first, and the ones that are over, newest first. A
 * tutor's say with whom, and count the days of their classes too. */
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { readByIds } from "@/lib/db/read-all";
import { centralDay } from "@/lib/dates/test-day";
import { classLabels } from "./apart";
import { adb, namesApart, rows } from "./db";

export interface PersonSession {
  id: string;
  at: string;
  /** "late" is a session that took place and is not written up. */
  status: string;
  minutes: number | null;
  over: boolean;
  /** For a tutor: the student, or the class. */
  who: { name: string; href: string } | null;
}

/** How many of each there are to come, and over. */
const MOST = 100;
const MINUTE = 60_000;

type Booked = {
  id: string;
  student_id: string;
  scheduled_start: string;
  status: string;
  duration_minutes: number | null;
  recap_email_sent: boolean | null;
};
type ClassDay = {
  id: string;
  cohort_id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string;
  cohorts: { name: string } | null;
};
type Name = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

/** A session that took place is done once its status went to the parents, and not written up until then: what Tutor pay
 *  (lib/tutor-pay/rules.ts) and Today go by. Sending the status leaves the booking itself "scheduled". */
const reported = (status: string, over: boolean, sent: boolean) =>
  over && (status === "scheduled" || status === "completed")
    ? sent
      ? "completed"
      : "late"
    : status;

export async function loadSessionsOf(
  id: string,
  tutor: boolean,
  now = Date.now()
): Promise<PersonSession[]> {
  const db = adb();
  const iso = new Date(now).toISOString();
  // a session still running begins at most this long ago: it counts as one to come
  const running = new Date(now - 240 * MINUTE).toISOString();
  const booked = (ahead: boolean) => {
    const q = db
      .from("bookings")
      .select("id, student_id, scheduled_start, status, duration_minutes, recap_email_sent")
      .or(`student_id.eq.${id},tutor_id.eq.${id}`)
      .is("cohort_id", null);
    return rows<Booked>(
      (ahead ? q.gt("scheduled_start", running) : q.lte("scheduled_start", iso))
        .order("scheduled_start", { ascending: ahead })
        .limit(MOST)
    );
  };
  const taught = (ahead: boolean) => {
    if (!tutor) return Promise.resolve([]);
    const q = db
      .from("sessions")
      .select("id, cohort_id, scheduled_start, scheduled_end, status, cohorts(name)")
      .eq("tutor_id", id)
      .not("cohort_id", "is", null);
    return rows<ClassDay>(
      (ahead ? q.gt("scheduled_end", iso) : q.lte("scheduled_end", iso))
        .order("scheduled_start", { ascending: ahead })
        .limit(MOST)
    );
  };
  const [b1, b2, c1, c2] = await Promise.all([
    booked(true),
    booked(false),
    taught(true),
    taught(false),
  ]);
  const one = <T extends { id: string }>(list: T[]) => [
    ...new Map(list.map((x) => [x.id, x])).values(),
  ];
  const bookings = one([...b1, ...b2]);
  const ended = (b: Booked) =>
    Date.parse(b.scheduled_start) + (b.duration_minutes ?? 60) * MINUTE <= now;
  const [outcomes, students] = await Promise.all([
    outcomesOf(
      db,
      bookings.filter(ended).map((b) => b.id)
    ),
    tutor
      ? readByIds([...new Set(bookings.map((b) => b.student_id))], (some) =>
          rows<Name>(db.from("users").select("id, first_name, last_name, email").in("id", some))
        )
      : [],
  ]);
  const names = namesApart(students);
  const all: PersonSession[] = [
    ...bookings.map((b) => ({
      id: b.id,
      at: b.scheduled_start,
      status: reported(shownStatus(b.status, outcomes.get(b.id)), ended(b), !!b.recap_email_sent),
      minutes: b.duration_minutes,
      over: ended(b),
      who: tutor
        ? { name: names.get(b.student_id) ?? "A student", href: `/admin/people/${b.student_id}` }
        : null,
    })),
    ...one([...c1, ...c2]).map((c) => {
      const over = Date.parse(c.scheduled_end) <= now;
      return {
        id: c.id,
        at: c.scheduled_start,
        status: over && c.status === "scheduled" ? "completed" : c.status,
        minutes: Math.round((Date.parse(c.scheduled_end) - Date.parse(c.scheduled_start)) / MINUTE),
        over,
        who: { name: c.cohorts?.name ?? "A class", href: `/admin/cohorts/${c.cohort_id}` },
      };
    }),
  ];
  const byTime = (a: PersonSession, b: PersonSession) => Date.parse(a.at) - Date.parse(b.at);
  return [
    ...all.filter((s) => !s.over).sort(byTime),
    ...all.filter((s) => s.over).sort((a, b) => byTime(b, a)),
  ];
}

/** The classes a tutor teaches now, two of one name told apart. */
export async function loadClassesOf(
  id: string,
  now = Date.now()
): Promise<Array<{ id: string; name: string; satDate: string | null }>> {
  type C = {
    id: string;
    name: string;
    status: string;
    sat_date: string | null;
    ended_at: string | null;
    archived_at: string | null;
    created_at: string;
  };
  const open = (
    await rows<C>(
      adb()
        .from("cohorts")
        .select("id, name, status, sat_date, ended_at, archived_at, created_at")
        .eq("tutor_user_id", id)
        .order("created_at", { ascending: false })
    )
  ).filter((c) => !cohortEnded(c, centralDay(now)));
  const labels = classLabels(
    open.map((c) => ({
      name: c.name,
      tutor: null,
      startsOn: null,
      satDate: c.sat_date,
      createdAt: c.created_at,
    }))
  );
  return open.map((c, i) => ({ id: c.id, name: labels[i], satDate: c.sat_date }));
}
