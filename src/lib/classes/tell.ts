import "server-only";
/*
 * Tells a Cohort class what changed, once each: its students, their parents and its tutor. The change is already
 * made when this runs, and it never throws. An email the provider refuses gives its claim back, and the hourly
 * job (/api/cron/trial-reminders) tries it again while the day is still ahead.
 */
import { adb } from "@/lib/admin/portal/db";
import { claimOnce, releaseClaim } from "@/lib/billing/alerts";
import { classMoved, classOff } from "@/lib/mail/class";
import type { Mail } from "@/lib/mail/mail";
import { dayOf, links, nameOf, parentsOf, people, rows, type Person } from "@/lib/mail/runs/kit";
import { sendMail } from "@/lib/mail/send";
import { momentAt, sessionAt } from "@/lib/mail/session-at";
import { closedClassSeats } from "@/lib/plans/class-seat";

const SOURCE = "class-email";

interface Reader {
  to: Person;
  /** The child a parent reads about; null for the student and the tutor. */
  child: Person | null;
  isTutor: boolean;
}

/** Everyone a class's news is for. `by`: only students who were in it by then. A student whose seat is closed
 *  (refunded or not paid) is not written to, nor are their parents. */
async function readersOf(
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

/** One email to each reader, once for `about`. How many went out now. */
async function tellEach(
  about: string,
  kind: string,
  readers: readonly Reader[],
  words: (r: Reader) => Mail
): Promise<number> {
  let sent = 0;
  for (const r of readers) {
    if (!r.to.email) continue;
    const key = `${kind}:${about}:${r.child ? `${r.child.id}:` : ""}${r.to.id}`;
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

const calendarOf = (r: Reader) =>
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
    const [{ tutor, readers }, next] = await Promise.all([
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
    return await tellEach(`${d.id}:${at}`, off ? "class-off" : "class-moved", readers, (r) => {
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
    });
  } catch (e) {
    console.error("[classes] the class was not told", e);
    return 0;
  }
}

/** Every change to a day still ahead: anyone not told yet is told. Never throws. */
export async function tellAllClassNews(): Promise<number> {
  try {
    const changed = await rows<{ id: string }>(
      adb()
        .from("sessions")
        .select("id")
        .not("cohort_id", "is", null)
        .or("moved_at.not.is.null,called_off_at.not.is.null")
        .gt("scheduled_end", new Date().toISOString())
        .limit(200)
    );
    let sent = 0;
    for (const { id } of changed) sent += await tellClassDay(id);
    return sent;
  } catch (e) {
    console.error("[classes] the changed days were not read", e);
    return 0;
  }
}
