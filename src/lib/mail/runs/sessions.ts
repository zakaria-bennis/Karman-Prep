import "server-only";
/*
 * Who is due the news of a session or a class: an outside tutor added, canceled or marked missed one of their own, a
 * Karman tutor wasn't there, or a student wasn't in class. One function an email, read from what just happened.
 * What an outside tutor does is written about only while the student is on their code.
 */
import { closedClassSeats } from "@/lib/plans/class-seat";
import * as own from "../own-session";
import { MOST_A_DAY, movedKey } from "@/lib/tutor-portal/own-session-words";
import { sessionAt } from "../session-at";
import * as say from "../student";
import { tutorAbsent } from "../tutor-absent";
import {
  DAY,
  ago,
  dayOf,
  links,
  nameOf,
  type ParentOf,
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
import { atThoseTimes, startKey } from "./set-again";

const MIN = 60_000;
/** A press can be taken back: what is undone this soon is never written about. */
const SETTLE_MS = 10 * MIN;
/** One added this close to its start can't wait that long: the emails go out every ten minutes. */
const HURRY_MS = 30 * MIN;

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

/** What one press did: the sessions it touched carry the same moment, the earliest session first. A day further back
 *  than what is written about, for the count of a day (capped). */
async function presses({ db, now, since }: Run, stamp: Stamp): Promise<Own[][]> {
  // a switch turned on today: nothing from before then was written, so nothing from then counts
  const from = since > ago(now, DAY) ? since : ago(new Date(since), DAY);
  const all = await pages<Own>((first, last) =>
    db
      .from("tutor_own_sessions")
      .select(COLUMNS)
      .gte(stamp, from)
      .lte(stamp, now.toISOString())
      .order(stamp)
      .order("starts_at")
      .order("id")
      .range(first, last)
  );
  const by = new Map<string, Own[]>();
  for (const s of all) {
    const key = `${s.tutor_user_id} ${s.student_user_id} ${s[stamp]}`;
    by.set(key, [...(by.get(key) ?? []), s]);
  }
  // a press just made may still be taken back
  const settled = now.getTime() - SETTLE_MS;
  return [...by.values()].filter(
    ([s]) =>
      stamp === "canceled_at" ||
      Date.parse(s[stamp]!) <= settled ||
      (stamp === "created_at" && hurried(s))
  );
}
const hurried = (s: Own) => Date.parse(s.starts_at) - Date.parse(s.created_at) <= HURRY_MS;

/** The presses to write about: a tutor trying things out doesn't fill an inbox. One with that many about the same
 *  student in the day before it is dropped for good: what came before it never changes, so it isn't sent the next day. */
function capped(all: Own[][], stamp: Stamp, since: string): Own[][] {
  const at = ([s]: Own[]) => Date.parse(s[stamp]!);
  return all.filter((press) => {
    const before = all.filter(
      (p) =>
        p[0].student_user_id === press[0].student_user_id &&
        at(p) < at(press) &&
        at(p) > at(press) - DAY
    );
    return at(press) >= Date.parse(since) && before.length < MOST_A_DAY;
  });
}

/** Those of these sessions the family was already told have moved (own-session-told.ts). */
async function movesTold({ db }: Run, ids: readonly string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const part of slices(ids))
    for (const r of await rows<{ key: string }>(
      db.from("mail_log").select("key").in("key", part.map(movedKey))
    ))
      out.add(r.key.slice(movedKey("").length));
  return out;
}

/** What an "added" is about; its key in the mail log starts with it (post.ts). */
const addedAbout = (s: Own) => `${s.student_user_id}:${s.created_at}`;

/** Which of these the reader was already written to about: that it moved, a reminder, or, for one added just before
 *  it started, that it was added. */
async function alreadyTold(run: Run, of: readonly Own[], to: "student" | "parent") {
  const { db } = run;
  const ids = of.map((s) => s.id);
  const out = await movesTold(run, ids);
  for (const part of slices(ids))
    for (const r of await rows<{ item: string }>(
      db
        .from("session_reminder_log")
        .select("item")
        .in(
          "item",
          part.map((id) => `own:${id}`)
        )
    ))
      out.add(r.item.slice("own:".length));
  for (const about of new Set(of.filter((s) => !out.has(s.id)).map(addedAbout))) {
    const went = await rows(
      db
        .from("mail_log")
        .select("key")
        .like("key", `${to}/own-added:${about}:%`)
        .eq("status", "sent")
        .limit(1)
    );
    if (went.length) for (const s of of) if (addedAbout(s) === about) out.add(s.id);
  }
  return out;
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
  left: Own[][],
  to: "student" | "parent",
  /** What the email is about, once for each. */
  about: (s: Own) => string,
  write: (p: own.OwnNews, press: Own[], zone: string | null, near: string | null) => Due["mail"]
): Promise<Due[]> {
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
        about: about(s),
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

/** Canceled before the family would have heard that it was added. */
const soon = (s: Own) => Date.parse(s.canceled_at!) - Date.parse(s.created_at) <= SETTLE_MS;

const ownAdded =
  (to: "student" | "parent"): Reader =>
  async (run) => {
    // one taken back at once counts for nothing
    const kept = (await presses(run, "created_at")).filter((press) =>
      press.some((s) => !s.canceled_at || !soon(s))
    );
    const due = capped(kept, "created_at", run.since);
    // the email about a move gave the new time already: "it is set" after it would be old news
    const moved = await movesTold(
      run,
      due.flat().map((s) => s.id)
    );
    const all = due
      .map((press) =>
        press.filter(
          (s) =>
            !s.canceled_at &&
            !moved.has(s.id) &&
            // ahead when it was added, and not over yet
            Date.parse(s.starts_at) > Date.parse(s.created_at) &&
            endOf(s) > run.now
        )
      )
      .filter((press) => press.length > 0);
    return each(run, all, to, addedAbout, (p, press, zone, near) =>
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
    const gone = await presses(run, "canceled_at");
    const told = await alreadyTold(run, gone.flat().filter(soon), to);
    const all = gone
      .map((press) =>
        press.filter(
          // still ahead when it was canceled, and they had heard of it, or were about to
          (s) =>
            Date.parse(s.starts_at) > Date.parse(s.canceled_at!) && (!soon(s) || told.has(s.id))
        )
      )
      .filter((press) => press.length > 0);
    // set again at the same time, or set again and canceled again: only what is so now is news
    const live = (await atThoseTimes(run.db, all.flat())).filter((s) => !s.canceled_at);
    const again = new Set(live.map(startKey));
    // one just set again may still be taken back, and a press is told once: all of it waits until that is settled
    const settled = run.now.getTime() - SETTLE_MS;
    const fresh = new Set(live.filter((s) => Date.parse(s.created_at) > settled).map(startKey));
    const last = new Map<string, Own>();
    for (const s of all.flat())
      if (
        Date.parse(s.canceled_at!) >=
        Date.parse(last.get(startKey(s))?.canceled_at ?? s.canceled_at!)
      )
        last.set(startKey(s), s);
    const news = capped(all, "canceled_at", run.since)
      .filter((press) => !press.some((s) => fresh.has(startKey(s))))
      .map((press) => press.filter((s) => !again.has(startKey(s)) && last.get(startKey(s)) === s))
      .filter((press) => press.length > 0);
    return each(
      run,
      news,
      to,
      (s) => `${s.student_user_id}:${s.canceled_at}`,
      (p, press) => own.ownCanceled({ ...p, later: press.length - 1, url: links.student() })
    );
  };

const ownMissed =
  (to: "student" | "parent"): Reader =>
  async (run) =>
    each(
      run,
      capped(
        (await presses(run, "no_show_at")).filter(([s]) => !s.canceled_at),
        "no_show_at",
        run.since
      ),
      to,
      // taken back and marked again, it is still the same session
      (s) => `session:${s.id}`,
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
    const got = await pages<{
      booking: {
        id: string;
        student_id: string;
        tutor_id: string;
        scheduled_start: string;
        scheduled_end: string;
      } | null;
    }>((from, to) =>
      db
        .from("session_attendance")
        .select(
          "booking:bookings!inner (id, student_id, tutor_id, scheduled_start, scheduled_end, cohort_id, status)"
        )
        .eq("outcome", "tutor_absent")
        .gte("decided_at", since)
        .is("booking.cohort_id", null)
        .neq("booking.status", "cancelled")
        .order("booking_id")
        .range(from, to)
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
        : new Map<string, ParentOf[]>(),
    ]);
    return all.flatMap((b) => {
      const student = who.get(b.student_id);
      if (!student) return [];
      return ((to === "student" ? [student] : (parents.get(b.student_id) ?? [])) as ParentOf[]).map(
        (p) => ({
          about: `booking:${b.id}`,
          userId: p.id,
          to: p.email,
          mail: tutorAbsent({
            to,
            student: nameOf(student, p.calls),
            tutor: nameOf(who.get(b.tutor_id), "the tutor"),
            session: sessionAt(
              new Date(b.scheduled_start),
              new Date(b.scheduled_end),
              p.time_zone,
              student.time_zone
            ),
            url:
              to === "student" ? links.student("schedule") : links.parent(student.id, "schedule"),
          }),
        })
      );
    });
  };
export const studentTutorAbsent = absent("student");
export const parentTutorAbsent = absent("parent");

/** Past this, "you missed class" is no news, whenever the marks were made. */
const CLASS_NEWS_MS = 2 * DAY;

/** A class the tutor marked them absent from, once the marks have settled and the class is over. */
export const missedClass: Reader = async ({ db, now, since }) => {
  const marks = await pages<{
    student_user_id: string;
    session: {
      id: string;
      scheduled_start: string;
      status: string | null;
      cohort_id: string | null;
      tutor: { first_name: string | null } | null;
    } | null;
  }>((from, to) =>
    db
      .from("class_attendance")
      .select(
        "student_user_id, session:sessions!inner (id, scheduled_start, status, cohort_id, tutor:users!sessions_tutor_id_fkey (first_name))"
      )
      .eq("present", false)
      .gte("marked_at", since)
      .lte("marked_at", ago(now, SETTLE_MS))
      .lte("session.scheduled_end", now.toISOString())
      .gte("session.scheduled_end", ago(now, CLASS_NEWS_MS))
      .not("session.cohort_id", "is", null)
      .neq("session.status", "cancelled")
      .order("session_id")
      .order("student_user_id")
      .range(from, to)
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
          url: links.student("library"),
        }),
      },
    ];
  });
};
