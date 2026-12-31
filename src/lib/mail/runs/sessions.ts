import "server-only";
/*
 * Who is due the news of a session or a class: an outside tutor added, canceled or marked missed one of their own, a
 * Karman tutor wasn't there, or a student wasn't in class. One function an email, read from what just happened.
 * What an outside tutor does is written about only while the student is on their code.
 */
import { closedClassSeats } from "@/lib/plans/class-seat";
import * as own from "../own-session";
import { sessionAt } from "../session-at";
import * as say from "../student";
import { tutorAbsent } from "../tutor-absent";
import {
  ago,
  dayOf,
  links,
  nameOf,
  pages,
  parentsOf,
  people,
  rows,
  slices,
  today,
  type Due,
  type Person,
  type Reader,
  type Run,
} from "./kit";

const MIN = 60_000;
/** A press can be taken back: what is undone this soon is never written about. */
const SETTLE_MS = 10 * MIN;
/** Of one kind to one student in a day. */
const MOST_A_DAY = 5;

interface Own {
  id: string;
  tutor_user_id: string;
  student_user_id: string;
  starts_at: string;
  minutes: number;
  join_url: string | null;
  created_at: string;
  canceled_at: string | null;
  no_show_at: string | null;
}
const COLUMNS =
  "id, tutor_user_id, student_user_id, starts_at, minutes, join_url, created_at, canceled_at, no_show_at";
type Stamp = "created_at" | "canceled_at" | "no_show_at";

/** What one press did: the sessions it touched carry the same moment, the earliest session first. */
async function presses({ db, now, since }: Run, stamp: Stamp): Promise<Own[][]> {
  const all = await pages<Own>((from, to) =>
    db
      .from("tutor_own_sessions")
      .select(COLUMNS)
      .gte(stamp, since)
      // a press just made may still be taken back
      .lte(stamp, stamp === "canceled_at" ? now.toISOString() : ago(now, SETTLE_MS))
      .order(stamp)
      .order("starts_at")
      .order("id")
      .range(from, to)
  );
  const by = new Map<string, Own[]>();
  for (const s of all) {
    const key = `${s.tutor_user_id} ${s.student_user_id} ${s[stamp]}`;
    by.set(key, [...(by.get(key) ?? []), s]);
  }
  return [...by.values()];
}

/** The first few presses about each student: a tutor trying things out doesn't fill an inbox. */
function capped(all: Own[][]): Own[][] {
  const count = new Map<string, number>();
  return all.filter(([s]) => {
    const n = (count.get(s.student_user_id) ?? 0) + 1;
    count.set(s.student_user_id, n);
    return n <= MOST_A_DAY;
  });
}

interface Family {
  student: Person;
  tutor: Person;
  /** Every parent's address once: their account's, and the one the tutor saved. */
  parents: { userId: string | null; to: string; zone: string | null }[];
}

/** Each of these students' people, by "<tutor> <student>"; only those on that tutor's code today. */
async function families({ db }: Run, all: readonly Own[][]): Promise<Map<string, Family>> {
  const ids = [...new Set(all.map(([s]) => s.student_user_id))];
  if (!ids.length) return new Map();
  const live: {
    student_user_id: string;
    parent_email: string | null;
    tutor: { tutor_user_id: string } | null;
  }[] = [];
  for (const part of slices(ids))
    live.push(
      ...(await rows<(typeof live)[number]>(
        db
          .from("tutor_affiliate_redemptions")
          .select("student_user_id, parent_email, tutor:tutor_affiliates!inner (tutor_user_id)")
          .in("student_user_id", part)
          .is("removed_at", null)
      ))
    );
  const [who, parents] = await Promise.all([
    people(db, [...ids, ...live.flatMap((r) => (r.tutor ? [r.tutor.tutor_user_id] : []))]),
    parentsOf(db, ids),
  ]);
  const out = new Map<string, Family>();
  for (const r of live) {
    const student = who.get(r.student_user_id);
    const tutor = r.tutor && who.get(r.tutor.tutor_user_id);
    if (!student || !tutor) continue;
    const seen = new Set([student.email?.trim().toLowerCase()]);
    const mine: Family["parents"] = [];
    const add = (userId: string | null, email: string | null, zone: string | null) => {
      const to = email?.trim().toLowerCase();
      if (!to || seen.has(to)) return;
      seen.add(to);
      mine.push({ userId, to, zone });
    };
    for (const p of parents.get(student.id) ?? []) add(p.id, p.email, p.time_zone);
    add(null, r.parent_email, null);
    out.set(`${tutor.id} ${student.id}`, { student, tutor, parents: mine });
  }
  return out;
}

const endOf = (s: Own) => new Date(Date.parse(s.starts_at) + s.minutes * MIN);

/** One email for each press, to the student or to their parents. */
async function each(
  run: Run,
  all: Own[][],
  to: "student" | "parent",
  stamp: Stamp,
  write: (p: own.OwnNews, press: Own[], zone: string | null, near: string | null) => Due["mail"]
): Promise<Due[]> {
  const left = capped(all);
  const who = await families(run, left);
  return left.flatMap((press): Due[] => {
    const [s] = press;
    const f = who.get(`${s.tutor_user_id} ${s.student_user_id}`);
    if (!f) return [];
    const readers =
      to === "student"
        ? [{ userId: f.student.id, to: f.student.email, zone: f.student.time_zone }]
        : f.parents;
    return readers.map((r) => {
      // not known: their student's, else the tutor's, and then the zone is named
      const near =
        to === "student" ? f.tutor.time_zone : (f.student.time_zone ?? f.tutor.time_zone);
      return {
        about: `${s.student_user_id}:${s[stamp]}`,
        userId: r.userId,
        to: r.to,
        replyTo: f.tutor.email ?? undefined,
        mail: write(
          {
            to,
            student: nameOf(f.student),
            tutor:
              [f.tutor.first_name, f.tutor.last_name].filter(Boolean).join(" ").trim() ||
              "Your tutor",
            session: sessionAt(new Date(s.starts_at), endOf(s), r.zone, near),
          },
          press,
          r.zone,
          near
        ),
      };
    });
  });
}

const ownAdded =
  (to: "student" | "parent"): Reader =>
  async (run) => {
    const now = run.now.toISOString();
    const all = (await presses(run, "created_at"))
      .map((press) => press.filter((s) => !s.canceled_at && s.starts_at > now))
      .filter((press) => press.length > 0);
    return each(run, all, to, "created_at", (p, press, zone, near) =>
      own.ownAdded({
        ...p,
        weeks: press.length,
        last: sessionAt(new Date(press.at(-1)!.starts_at), endOf(press.at(-1)!), zone, near).day,
        joinUrl: press[0].join_url,
        url: links.student(),
      })
    );
  };

const ownCanceled =
  (to: "student" | "parent"): Reader =>
  async (run) => {
    const all = (await presses(run, "canceled_at"))
      .map((press) =>
        press.filter(
          (s) =>
            // still ahead when it was canceled, and there long enough for them to have heard of it
            s.starts_at > s.canceled_at! &&
            Date.parse(s.canceled_at!) - Date.parse(s.created_at) > SETTLE_MS
        )
      )
      .filter((press) => press.length > 0);
    return each(run, all, to, "canceled_at", (p, press) =>
      own.ownCanceled({ ...p, later: press.length - 1, url: links.student() })
    );
  };

const ownMissed =
  (to: "student" | "parent"): Reader =>
  async (run) =>
    each(
      run,
      (await presses(run, "no_show_at")).filter(([s]) => !s.canceled_at),
      to,
      "no_show_at",
      (p) => own.ownMissed(p)
    );

export const studentOwnAdded = ownAdded("student");
export const parentOwnAdded = ownAdded("parent");
export const studentOwnCanceled = ownCanceled("student");
export const parentOwnCanceled = ownCanceled("parent");
export const studentOwnMissed = ownMissed("student");
export const parentOwnMissed = ownMissed("parent");

/** A Karman tutor who, by Zoom, never came to a 1:1: the hour stays with the family (attendance/decide.ts). */
const absent =
  (to: "student" | "parent"): Reader =>
  async ({ db, since }) => {
    const got = await rows<{
      booking: {
        id: string;
        student_id: string;
        tutor_id: string;
        scheduled_start: string;
        scheduled_end: string;
      } | null;
    }>(
      db
        .from("session_attendance")
        .select(
          "booking:bookings!inner (id, student_id, tutor_id, scheduled_start, scheduled_end, cohort_id, status)"
        )
        .eq("outcome", "tutor_absent")
        .gte("decided_at", since)
        .is("booking.cohort_id", null)
        .neq("booking.status", "cancelled")
        .limit(200)
    );
    const all = got.flatMap((r) => (r.booking ? [r.booking] : []));
    const [who, parents] = await Promise.all([
      people(
        db,
        all.flatMap((b) => [b.student_id, b.tutor_id])
      ),
      to === "parent"
        ? parentsOf(
            db,
            all.map((b) => b.student_id)
          )
        : new Map<string, Person[]>(),
    ]);
    return all.flatMap((b) => {
      const student = who.get(b.student_id);
      if (!student) return [];
      return (to === "student" ? [student] : (parents.get(b.student_id) ?? [])).map((p) => ({
        about: `booking:${b.id}`,
        userId: p.id,
        to: p.email,
        mail: tutorAbsent({
          to,
          student: nameOf(student),
          tutor: nameOf(who.get(b.tutor_id), "the tutor"),
          session: sessionAt(
            new Date(b.scheduled_start),
            new Date(b.scheduled_end),
            p.time_zone,
            student.time_zone
          ),
          url: to === "student" ? links.student("schedule") : links.parent(student.id, "schedule"),
        }),
      }));
    });
  };
export const studentTutorAbsent = absent("student");
export const parentTutorAbsent = absent("parent");

/** A class the tutor marked them absent from, once the marks have settled and the class is over. */
export const missedClass: Reader = async ({ db, now, since }) => {
  const marks = await rows<{
    student_user_id: string;
    session: {
      id: string;
      scheduled_start: string;
      status: string | null;
      cohort_id: string | null;
      tutor: { first_name: string | null } | null;
    } | null;
  }>(
    db
      .from("class_attendance")
      .select(
        "student_user_id, session:sessions!inner (id, scheduled_start, status, cohort_id, tutor:users!sessions_tutor_id_fkey (first_name))"
      )
      .eq("present", false)
      .gte("marked_at", since)
      .lte("marked_at", ago(now, SETTLE_MS))
      .lte("session.scheduled_end", now.toISOString())
      .not("session.cohort_id", "is", null)
      .neq("session.status", "cancelled")
      .limit(500)
  );
  const who = await people(
    db,
    marks.map((m) => m.student_user_id)
  );
  const closed = await closedClassSeats([...who.values()].map((p) => p.clerk_id));
  return marks.flatMap(({ student_user_id, session }) => {
    const p = who.get(student_user_id);
    if (!p || !session || closed.has(p.clerk_id)) return [];
    const start = session.scheduled_start;
    return [
      {
        about: `class:${session.id}`,
        userId: p.id,
        to: p.email,
        mail: say.missedClass({
          first: p.first_name?.trim() || null,
          tutor: session.tutor?.first_name?.trim() || "your tutor",
          day: dayOf(start, p.time_zone),
          today: today(new Date(start), p.time_zone) === today(now, p.time_zone),
          url: links.student("chat"),
        }),
      },
    ];
  });
};
