import "server-only";
/*
 * Tells a Cohort class what changed, once each: its students, their parents and its tutor. The change is already
 * made when this runs, and it never throws. An email the provider refuses gives its claim back, and the hourly
 * job (/api/cron/trial-reminders) tries it again while the day is still ahead.
 */
import { adb } from "@/lib/admin/portal/db";
import { claimOnce, releaseClaim } from "@/lib/billing/alerts";
import { classMoved, classOff, classPlaced } from "@/lib/mail/class";
import type { Mail } from "@/lib/mail/mail";
import {
  DAY,
  ago,
  dayOf,
  links,
  nameOf,
  pages,
  parentsOf,
  people,
  rows,
  type Person,
} from "@/lib/mail/runs/kit";
import { sendMail } from "@/lib/mail/send";
import { momentAt, sessionAt } from "@/lib/mail/session-at";
import { closedClassSeats } from "@/lib/plans/class-seat";

const SOURCE = "class-email";
/** The hourly look begins nothing new after this long: Cloudflare ends the job at 15 minutes. */
const LIMIT_MS = 10 * 60_000;

export interface Reader {
  to: Person;
  /** The child a parent reads about; null for the student and the tutor. */
  child: Person | null;
  isTutor: boolean;
}

/** Everyone a class's news is for. `by`: only students who were in it by then. A student whose seat is closed
 *  (refunded or not paid) is not written to, nor are their parents. */
export async function readersOf(
  cohortId: string,
  tutorId: string,
  by: string
): Promise<{ tutor: Person | undefined; readers: Reader[] }> {
  const db = adb();
  const members = await rows<{ user_id: string }>(
    db
      .from("cohort_members")
      .select("user_id")
      .eq("cohort_id", cohortId)
      .is("left_at", null)
      .lte("joined_at", by)
  );
  const ids = members.map((m) => m.user_id);
  const who = await people(db, [...ids, tutorId]);
  const [closed, parents] = await Promise.all([
    closedClassSeats(ids.flatMap((id) => who.get(id)?.clerk_id ?? [])),
    parentsOf(db, ids),
  ]);
  const tutor = who.get(tutorId);
  return {
    tutor,
    readers: [
      ...ids.flatMap((id): Reader[] => {
        const s = who.get(id);
        if (!s || closed.has(s.clerk_id)) return [];
        return [
          { to: s, child: null, isTutor: false },
          ...(parents.get(id) ?? []).map((to) => ({ to, child: s, isTutor: false })),
        ];
      }),
      ...(tutor ? [{ to: tutor, child: null, isTutor: true }] : []),
    ],
  };
}

/** The keys that begin so and are claimed already. Read for a whole class at once: the hourly look would
 *  otherwise ask for every one of its readers again, each hour. */
async function toldOf(front: string): Promise<Set<string>> {
  const told = await pages<{ external_event_id: string }>((from, to) =>
    adb()
      .from("webhook_events")
      .select("external_event_id")
      .eq("source", SOURCE)
      .like("external_event_id", `${front}:%`)
      .order("external_event_id")
      .range(from, to)
  );
  return new Set(told.map((t) => t.external_event_id));
}

/** One email to each reader, once for `about`. How many went out now. `told`: keys known to be claimed. */
export async function tellEach(
  about: string,
  kind: string,
  readers: readonly Reader[],
  words: (r: Reader) => Mail,
  told: ReadonlySet<string> = new Set()
): Promise<number> {
  let sent = 0;
  for (const r of readers) {
    if (!r.to.email) continue;
    const key = `${kind}:${about}:${r.child ? `${r.child.id}:` : ""}${r.to.id}`;
    if (told.has(key)) continue;
    if (!(await claimOnce(key, kind, undefined, SOURCE))) continue;
    const ok = await sendMail(r.to.email, words(r), { once: key }).catch((e) => {
      console.error("[classes] an email was not sent", e);
      return false;
    });
    if (ok) sent += 1;
    else await releaseClaim(key, SOURCE);
  }
  return sent;
}

export const calendarOf = (r: Reader) =>
  r.isTutor
    ? links.tutor("?page=schedule")
    : r.child
      ? links.parent(r.child.id)
      : links.student("schedule");

type Day = {
  id: string;
  cohort_id: string;
  tutor_id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string;
  moved_from: string | null;
  moved_at: string | null;
  called_off_at: string | null;
  cohort: { name: string } | null;
};

/** A class day that was moved or called off. */
export async function tellClassDay(id: string): Promise<number> {
  try {
    const db = adb();
    const [d] = await rows<Day>(
      db
        .from("sessions")
        .select(
          "id, cohort_id, tutor_id, scheduled_start, scheduled_end, status, moved_from, moved_at, called_off_at, cohort:cohorts (name)"
        )
        .eq("id", id)
        .not("cohort_id", "is", null)
    );
    const off = d?.status === "cancelled";
    const at = off ? d.called_off_at : d?.moved_at;
    if (!d || !at || Date.parse(d.scheduled_end) <= Date.now()) return 0;
    const [about, kind] = [`${d.id}:${at}`, off ? "class-off" : "class-moved"];
    const [told, { tutor, readers }, next] = await Promise.all([
      toldOf(`${kind}:${about}`),
      readersOf(d.cohort_id, d.tutor_id, at),
      rows<{ scheduled_start: string }>(
        db
          .from("sessions")
          .select("scheduled_start")
          .eq("cohort_id", d.cohort_id)
          .eq("status", "scheduled")
          .gt("scheduled_start", new Date().toISOString())
          .order("scheduled_start")
          .limit(1)
      ),
    ]);
    return await tellEach(
      about,
      kind,
      readers,
      (r) => {
        const zone = r.to.time_zone;
        const p = {
          student: r.child ? nameOf(r.child) : null,
          tutor: r.isTutor ? null : nameOf(tutor, "your tutor"),
          className: d.cohort?.name ?? "Your class",
          session: sessionAt(new Date(d.scheduled_start), new Date(d.scheduled_end), zone),
          url: calendarOf(r),
        };
        return off
          ? classOff({ ...p, next: next[0] ? dayOf(next[0].scheduled_start, zone) : null })
          : classMoved({ ...p, was: momentAt(new Date(d.moved_from ?? at), zone) });
      },
      told
    );
  } catch (e) {
    console.error("[classes] the class was not told", e);
    return 0;
  }
}

/** The next class day, or none; and how many there are in all. */
export async function daysOf(cohortId: string) {
  const all = await rows<{ scheduled_start: string; scheduled_end: string }>(
    adb()
      .from("sessions")
      .select("scheduled_start, scheduled_end")
      .eq("cohort_id", cohortId)
      .eq("status", "scheduled")
      .gt("scheduled_start", new Date().toISOString())
      .order("scheduled_start")
  );
  return {
    count: all.length,
    next: (zone: string | null) =>
      all[0]
        ? sessionAt(new Date(all[0].scheduled_start), new Date(all[0].scheduled_end), zone)
        : null,
  };
}

type Seat = {
  user_id: string;
  joined_at: string;
  cohort: { id: string; name: string; tutor_user_id: string } | null;
};
const SEAT =
  "user_id, joined_at, cohort:cohorts!cohort_members_cohort_id_fkey (id, name, tutor_user_id)";

/** Students who were placed in a class, and their parents. Once for each time they are placed. The class and
 *  its people are read once for them all. */
async function tellSeats(seats: readonly Seat[], until = Infinity): Promise<number> {
  const c = seats[0]?.cohort;
  if (!c) return 0;
  try {
    const last = seats.reduce(
      (a, m) => (Date.parse(m.joined_at) > Date.parse(a) ? m.joined_at : a),
      seats[0].joined_at
    );
    const [told, { tutor, readers }, days] = await Promise.all([
      toldOf(`class-placed:${c.id}`),
      readersOf(c.id, c.tutor_user_id, last),
      daysOf(c.id),
    ]);
    let sent = 0;
    for (const m of seats) {
      if (Date.now() >= until) break;
      const mine = readers.filter((r) => !r.isTutor && (r.child ?? r.to).id === m.user_id);
      sent += await tellEach(
        `${c.id}:${m.joined_at}`,
        "class-placed",
        mine,
        (r) =>
          classPlaced({
            first: r.to.first_name?.trim() || null,
            student: r.child ? nameOf(r.child) : null,
            tutor: nameOf(tutor, "your tutor"),
            className: c.name,
            session: days.next(r.to.time_zone),
            days: days.count,
            url: calendarOf(r),
          }),
        told
      );
    }
    return sent;
  } catch (e) {
    console.error("[classes] a placed student was not told", e);
    return 0;
  }
}

export async function tellPlaced(cohortId: string, userId: string): Promise<number> {
  try {
    return await tellSeats(
      await rows<Seat>(
        adb()
          .from("cohort_members")
          .select(SEAT)
          .eq("cohort_id", cohortId)
          .eq("user_id", userId)
          .is("left_at", null)
      )
    );
  } catch (e) {
    console.error("[classes] a placed student was not told", e);
    return 0;
  }
}

/** Every change to a day still ahead, and everyone placed in the last day: who was not told yet is told. Never
 *  throws. */
export async function tellAllClassNews(): Promise<number> {
  const until = Date.now() + LIMIT_MS;
  try {
    const db = adb();
    const now = new Date();
    const [placed, changed] = await Promise.all([
      // who was placed longest ago first: they are the first this stops looking at
      pages<Seat>((from, to) =>
        db
          .from("cohort_members")
          .select(SEAT)
          .is("left_at", null)
          .gt("joined_at", ago(now, DAY))
          .order("joined_at")
          .order("user_id")
          .range(from, to)
      ),
      pages<{ id: string }>((from, to) =>
        db
          .from("sessions")
          .select("id")
          .not("cohort_id", "is", null)
          .or("moved_at.not.is.null,called_off_at.not.is.null")
          .gt("scheduled_end", now.toISOString())
          .order("scheduled_start")
          .order("id")
          .range(from, to)
      ),
    ]);
    const classes = new Map<string, Seat[]>();
    for (const m of placed)
      if (m.cohort) classes.set(m.cohort.id, [...(classes.get(m.cohort.id) ?? []), m]);
    let sent = 0;
    for (const { id } of changed) {
      if (Date.now() >= until) break;
      sent += await tellClassDay(id);
    }
    for (const seats of classes.values()) {
      if (Date.now() >= until) break;
      sent += await tellSeats(seats, until);
    }
    return sent;
  } catch (e) {
    console.error("[classes] the changed days were not read", e);
    return 0;
  }
}
