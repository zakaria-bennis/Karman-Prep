import { addDayKey } from "@/lib/dates/calendar-days";
import { outcomesOf } from "@/lib/attendance/read";
import { notTaught, shownStatus } from "@/lib/attendance/rules";
import "server-only";
/* Who is due each of the tutor's emails. Outside tutors have a code and students who used it; Karman's own have
 * students assigned to them and sessions booked with them. */
import { loadFindings } from "@/lib/tutor-portal/findings-server";
import { QUIET_DAYS } from "@/lib/tutor-portal/rules";
import { predictedScore } from "@/lib/progress-glance/levels";
import { loadScoreHistory } from "@/lib/progress-glance/server";
import { awayOf } from "@/lib/tutor-portal/away";
import { glance, people as studentsById } from "@/lib/tutor-portal/load";
import { momentAt, sessionAt } from "../session-at";
import * as say from "../tutor";
import {
  DAY,
  HOUR,
  ago,
  between,
  dayOf,
  isSunday,
  later,
  links,
  nameOf,
  pages,
  people,
  rows,
  rowsOf,
  today,
  type Due,
  type DueLater,
  type LateReader,
  type Person,
  type Reader,
  type Run,
} from "./kit";

const to = (p: Person, about: string, mail: Due["mail"]): Due => ({
  about,
  userId: p.id,
  to: p.email,
  mail,
});
const late = (p: Person, about: string, write: DueLater["write"]): DueLater => ({
  about,
  userId: p.id,
  to: p.email,
  write,
});
const page = (student: Person | undefined) =>
  links.tutor(student ? `?student=${encodeURIComponent(student.clerk_id)}` : "");

export const welcomeTutor: Reader = async ({ db, since }) => {
  const made = await pages<{ id: string; tutor_user_id: string; seat_limit: number }>((from, to) =>
    db
      .from("tutor_affiliates")
      .select("id, tutor_user_id, seat_limit")
      .gte("created_at", since)
      .order("id")
      .range(from, to)
  );
  if (!made.length) return [];
  const [who, codes] = await Promise.all([
    people(
      db,
      made.map((m) => m.tutor_user_id)
    ),
    rowsOf<{ affiliate_id: string; code: string }>(
      made.map((m) => m.id),
      (part, from, to) =>
        db
          .from("tutor_affiliate_codes")
          .select("affiliate_id, code")
          .in("affiliate_id", part)
          .is("retired_at", null)
          .order("id")
          .range(from, to)
    ),
  ]);
  return made.flatMap((m) => {
    const p = who.get(m.tutor_user_id);
    const code = codes.find((c) => c.affiliate_id === m.id)?.code;
    return p && code
      ? [
          to(
            p,
            `code:${m.id}`,
            say.welcomeTutor({
              first: p.first_name,
              code,
              link: `${links.join()}/${code}`,
              seats: m.seat_limit,
              url: links.tutor(),
            })
          ),
        ]
      : [];
  });
};

export const studentJoined: Reader = async ({ db, since }) => {
  const joined = await pages<{ id: string; affiliate_id: string; student_user_id: string }>(
    (from, to) =>
      db
        .from("tutor_affiliate_redemptions")
        .select("id, affiliate_id, student_user_id")
        .gte("redeemed_at", since)
        .is("removed_at", null)
        .order("id")
        .range(from, to)
  );
  if (!joined.length) return [];
  const groups = [...new Set(joined.map((j) => j.affiliate_id))];
  const [tutors, live] = await Promise.all([
    rowsOf<{ id: string; tutor_user_id: string; seat_limit: number }>(groups, (part, from, to) =>
      db
        .from("tutor_affiliates")
        .select("id, tutor_user_id, seat_limit")
        .in("id", part)
        .order("id")
        .range(from, to)
    ),
    rowsOf<{ affiliate_id: string }>(groups, (part, from, to) =>
      db
        .from("tutor_affiliate_redemptions")
        .select("affiliate_id")
        .in("affiliate_id", part)
        .is("removed_at", null)
        .order("id")
        .range(from, to)
    ),
  ]);
  const who = await people(db, [
    ...joined.map((j) => j.student_user_id),
    ...tutors.map((t) => t.tutor_user_id),
  ]);
  return joined.flatMap((j) => {
    const t = tutors.find((x) => x.id === j.affiliate_id);
    const p = t && who.get(t.tutor_user_id);
    const student = who.get(j.student_user_id);
    if (!p || !student) return [];
    const mail = say.studentJoined({
      student: nameOf(student, "A student"),
      count: live.filter((l) => l.affiliate_id === t.id).length,
      seats: t.seat_limit,
      url: page(student),
    });
    return [to(p, `joined:${j.id}`, mail)];
  });
};

export const newStudent: LateReader = async ({ db, since, now }) => {
  const given = await pages<{ id: string; tutor_user_id: string; student_user_id: string }>(
    (from, to) =>
      db
        .from("tutor_assignments")
        .select("id, tutor_user_id, student_user_id")
        .gte("started_at", since)
        .is("ended_at", null)
        .order("id")
        .range(from, to)
  );
  if (!given.length) return [];
  const who = await people(
    db,
    given.flatMap((g) => [g.tutor_user_id, g.student_user_id])
  );
  const scores = await loadScoreHistory(
    given.map((g) => g.student_user_id),
    db
  );
  return given.flatMap((g) => {
    const p = who.get(g.tutor_user_id);
    const s = who.get(g.student_user_id);
    if (!p || !s) return [];
    return [
      late(p, `assigned:${g.id}`, async () => {
        const last = (scores.get(s.id) ?? []).at(-1);
        const [sat] = await rows<{ test_date: string }>(
          db
            .from("student_test_dates")
            .select("test_date")
            .eq("user_id", s.id)
            .is("removed_at", null)
            .gte("test_date", today(now, s.time_zone))
            .order("test_date")
            .limit(1)
        );
        const teach = (await loadFindings(s.clerk_id, now.getTime()))?.teach ?? [];
        return say.newStudent({
          student: nameOf(s, "A new student"),
          score: last ? predictedScore(last.low, last.high) : null,
          goal: s.goal_sat_score,
          sat: sat ? dayOf(sat.test_date) : null,
          weakest: teach.slice(0, 3).map((t) => t.name),
          url: page(s),
        });
      }),
    ];
  });
};

type Booking = {
  id: string;
  student_id: string;
  tutor_id: string;
  scheduled_start: string;
  scheduled_end: string;
};
const BOOKING = "id, student_id, tutor_id, scheduled_start, scheduled_end";
type Unsent = Booking & { status_draft: unknown };

async function news(
  run: Run,
  kind: "booked" | "moved" | "canceled",
  list: readonly { b: Booking; about: string; was?: string | null; asked?: boolean }[]
): Promise<DueLater[]> {
  const who = await people(
    run.db,
    list.flatMap(({ b }) => [b.student_id, b.tutor_id])
  );
  return list.flatMap(({ b, about, was, asked }) => {
    const p = who.get(b.tutor_id);
    const s = who.get(b.student_id);
    if (!p?.email || !s) return [];
    return [
      late(p, about, async () => {
        const teach =
          kind === "canceled"
            ? []
            : ((await loadFindings(s.clerk_id, run.now.getTime()))?.teach ?? []);
        return say.sessionNews({
          kind,
          student: nameOf(s, "A student"),
          session: sessionAt(new Date(b.scheduled_start), new Date(b.scheduled_end), p.time_zone),
          was: was ? momentAt(new Date(was), p.time_zone) : undefined,
          asked,
          teach: teach.length
            ? teach
                .slice(0, 2)
                .map((t) => t.name)
                .join(", then ")
            : null,
          url: kind === "canceled" ? links.tutor("?page=schedule") : page(s),
        });
      }),
    ];
  });
}

export const booked: LateReader = async (run) => {
  const fresh = await pages<Booking>((from, to) =>
    run.db
      .from("bookings")
      .select(BOOKING)
      .is("cohort_id", null)
      .eq("status", "scheduled")
      .gte("created_at", run.since)
      .gt("scheduled_start", run.now.toISOString())
      .order("id")
      .range(from, to)
  );
  return news(
    run,
    "booked",
    fresh.map((b) => ({ b, about: `booking:${b.id}` }))
  );
};

/** Moves and cancels. A tutor cancels a session themselves, so they know of that one; a move they asked for is made
 *  by Karman (bookings/move-asks.ts), so they are told of it as well. */
async function changes(run: Run, kind: "move" | "cancel") {
  const made = await pages<{
    id: string;
    booking_id: string;
    from_start: string | null;
    by_tutor: boolean;
  }>((from, to) =>
    run.db
      .from("booking_changes")
      .select("id, booking_id, from_start, by_tutor, created_at")
      .eq("kind", kind)
      .in("by_tutor", kind === "move" ? [true, false] : [false])
      .gte("created_at", run.since)
      .order("created_at")
      .order("id")
      .range(from, to)
  );
  if (!made.length) return [];
  const all = await rowsOf<Booking>([...new Set(made.map((m) => m.booking_id))], (part, from, to) =>
    run.db.from("bookings").select(BOOKING).in("id", part).order("id").range(from, to)
  );
  // a session moved twice is told once, with where it is now
  const last = new Map(made.map((m) => [m.booking_id, m]));
  return all.flatMap((b) => {
    const m = last.get(b.id);
    if (!m) return [];
    const was = kind === "move" ? m.from_start : null;
    return [{ b, about: `change:${m.id}`, was, asked: kind === "move" && m.by_tutor }];
  });
}
export const moved: LateReader = async (run) => news(run, "moved", await changes(run, "move"));
export const canceled: LateReader = async (run) =>
  news(run, "canceled", await changes(run, "cancel"));

/** A move they asked for that was not made: the session keeps its time. */
export const moveKept: Reader = async ({ db, since, now }) => {
  const kept = await pages<{
    id: string;
    to_start: string;
    from_start: string;
    booking: Booking & { status: string };
  }>((from, to) =>
    db
      .from("session_move_asks")
      .select(`id, from_start, to_start, booking:bookings!inner (${BOOKING}, status)`)
      .eq("outcome", "kept")
      .gte("settled_at", since)
      .order("id")
      .range(from, to)
  );
  // one canceled, begun or moved since is no longer what they asked about
  const still = kept.filter(
    ({ booking: b, from_start }) =>
      b.status === "scheduled" &&
      Date.parse(b.scheduled_start) > now.getTime() &&
      Date.parse(b.scheduled_start) === Date.parse(from_start)
  );
  const who = await people(
    db,
    still.flatMap(({ booking: b }) => [b.student_id, b.tutor_id])
  );
  return still.flatMap(({ id, to_start, booking: b }) => {
    const [p, s] = [who.get(b.tutor_id), who.get(b.student_id)];
    if (!p || !s) return [];
    const mail = say.moveKept({
      student: nameOf(s, "your student"),
      session: sessionAt(new Date(b.scheduled_start), new Date(b.scheduled_end), p.time_zone),
      to: momentAt(new Date(to_start), p.time_zone),
      url: links.tutor("?page=schedule"),
    });
    return [to(p, `ask:${id}`, mail)];
  });
};

/** Sunday evening, the sessions and classes of the seven days ahead. */
export const weekAhead: Reader = async ({ db, now }) => {
  const until = ago(now, -8 * DAY);
  const [one, classes, owed] = await Promise.all([
    pages<Booking>((from, to) =>
      db
        .from("bookings")
        .select(BOOKING)
        .is("cohort_id", null)
        .eq("status", "scheduled")
        .gt("scheduled_start", now.toISOString())
        .lt("scheduled_start", until)
        .order("id")
        .range(from, to)
    ),
    pages<{ tutor_id: string; scheduled_start: string; cohort: { name: string } | null }>(
      (from, to) =>
        db
          .from("sessions")
          .select("tutor_id, scheduled_start, cohort:cohorts (name)")
          .not("cohort_id", "is", null)
          .neq("status", "cancelled")
          .gt("scheduled_start", now.toISOString())
          .lt("scheduled_start", until)
          .order("id")
          .range(from, to)
    ),
    unsent({ db, now, since: "" }, 0, 7 * DAY),
  ]);
  const who = await people(db, [
    ...one.flatMap((b) => [b.tutor_id, b.student_id]),
    ...classes.map((c) => c.tutor_id),
  ]);
  const tutors = [...new Set([...one, ...classes].map((s) => s.tutor_id))];
  return tutors.flatMap((id) => {
    const p = who.get(id);
    if (!p || !isSunday(now, p.time_zone) || !between(now, p.time_zone, 17, 21)) return [];
    // up to and with next Sunday where the tutor lives: a day only has its name here, so a second Monday would
    // read as tomorrow
    const last = addDayKey(today(now, p.time_zone), 7);
    const mine = (s: { tutor_id: string; scheduled_start: string }) =>
      s.tutor_id === id && today(new Date(s.scheduled_start), p.time_zone) <= last;
    const sessions = [
      ...one.filter(mine).map((b) => ({
        at: b.scheduled_start,
        student: nameOf(who.get(b.student_id), "A student"),
      })),
      ...classes
        .filter(mine)
        .map((c) => ({ at: c.scheduled_start, student: c.cohort?.name ?? "Class" })),
    ]
      .sort((a, b) => a.at.localeCompare(b.at))
      .map(({ at, student }) => {
        const s = sessionAt(new Date(at), new Date(Date.parse(at) + HOUR), p.time_zone);
        return {
          student,
          day: s.day.split(",")[0],
          time: momentAt(new Date(at), p.time_zone).split(", ")[2],
        };
      });
    if (!sessions.length) return [];
    const mail = say.weekAhead({
      first: p.first_name,
      sessions,
      owed: owed.filter((o) => o.tutor_id === id).length,
      url: links.tutor(),
    });
    return [to(p, `sunday:${today(now, p.time_zone)}`, mail)];
  });
};

/** Private sessions that ended between `from` and `until` ago with no status sent to the family. */
const unsent = async ({ db, now }: Run, from: number, until: number) => {
  const list = await pages<Unsent>((from, to) =>
    db
      .from("bookings")
      .select(`${BOOKING}, status_draft`)
      .is("cohort_id", null)
      // a class's booking from before it was kept as a class: its status is not written here
      .not("plan_tier", "in", "(small_group,group)")
      .eq("recap_email_sent", false)
      .not("status", "in", "(cancelled,no_show)")
      .gte("scheduled_end", ago(now, until))
      .lte("scheduled_end", ago(now, from))
      .order("id")
      .range(from, to)
  );
  const outcomes = await outcomesOf(
    db,
    list.map((b) => b.id)
  );
  return list.filter((b) => !notTaught(shownStatus("scheduled", outcomes.get(b.id))));
};

/** Two hours after a session, by when Zoom's transcript and the draft are usually there. */
export const statusDue: Reader = async (run) => {
  const wait = (await unsent(run, 2 * HOUR, DAY)).filter(
    (b) => b.scheduled_end >= later(run.since, ago(run.now, DAY))
  );
  const who = await people(
    run.db,
    wait.flatMap((b) => [b.tutor_id, b.student_id])
  );
  return wait.flatMap((b) => {
    const p = who.get(b.tutor_id);
    // never late at night: it waits for the morning
    if (!p || !between(run.now, p.time_zone, 8, 22)) return [];
    const mail = say.statusDue({
      student: nameOf(who.get(b.student_id), "Your student"),
      day: dayOf(b.scheduled_start, p.time_zone),
      drafted: !!b.status_draft,
      url: links.tutor(`?page=chat&view=statuses&status=${b.id}`),
    });
    return [to(p, `booking:${b.id}`, mail)];
  });
};

/** Longer ago than this and the tutor has seen it on Today: an old one is not news. */
const NEWS_DAYS = 2;
/** A Karman tutor's Private student who began to slip, by the same rule their pages show (tutor-portal/rules.ts,
 *  slipOf), once for each time. A student marked as away never does. */
export const studentSlipping: Reader = async ({ db, now }) => {
  const pairs = await pages<{ tutor_user_id: string; student_user_id: string }>((from, to) =>
    db
      .from("tutor_assignments")
      .select("tutor_user_id, student_user_id")
      .is("ended_at", null)
      .order("id")
      .range(from, to)
  );
  const tutors = await people(
    db,
    pairs.map((x) => x.tutor_user_id)
  );
  const awake = [...tutors.values()].filter((p) => between(now, p.time_zone, 9, 12));
  const due: Due[] = [];
  for (const p of awake) {
    const mine = pairs.filter((x) => x.tutor_user_id === p.id).map((x) => x.student_user_id);
    const roster = await glance(
      await studentsById([...new Set(mine)], "id"),
      () => ({ track: "private", cohortId: null }),
      now.getTime(),
      new Map(),
      new Map(),
      p.time_zone ?? undefined,
      await awayOf(p.id)
    );
    for (const s of roster) {
      if (!s.slip || !s.slipFrom || s.slipFrom < ago(now, NEWS_DAYS * DAY).slice(0, 10)) continue;
      // the pages can do without a read that failed; an email that says "no practice" cannot
      if (s.slip === "quiet") {
        const lately = await rows<{ id: string }>(
          db
            .from("quiz_runs")
            .select("id")
            .eq("student_id", s.clerkId)
            .gte("started_at", ago(now, QUIET_DAYS * DAY))
            .limit(1)
        );
        if (lately.length) continue;
      }
      const what =
        s.slip === "homework"
          ? `${s.homeworkLate} homeworks are late.`
          : s.lastActive
            ? `No practice since ${dayOf(s.lastActive, p.time_zone)}.`
            : "No practice yet.";
      const url = links.tutor(`?page=chat&with=${encodeURIComponent(s.clerkId)}`);
      due.push(
        to(
          p,
          `slipping:${s.id}:${s.slip}:${s.slipFrom}`,
          say.studentSlipping({ student: s.name, what, url })
        )
      );
    }
  }
  return due;
};
