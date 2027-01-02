import "server-only";
/*
 * Every ten minutes, from the every-2-minutes cron: for each email whose switch is on, reads who is due it and
 * sends to those not written to yet, in turns; while more wait than one run sends, it goes on two minutes later. An email that is off is not read for at all. Never throws. The ones about a
 * payment or a role go out at that moment instead (post.ts, postNow).
 */
import { atOnce } from "../at-once";
import { keyOf, mailsOn, markSaid, post } from "../post";
import { CLOSED, isStopped } from "../stops";
import { untypedAdmin } from "@/lib/school/db";
import { SWITCHED, type MailId } from "../switches";
import {
  DAY,
  ago,
  later,
  rowsOf,
  type Due,
  type DueLater,
  type LateReader,
  type Reader,
  type Run,
} from "./kit";
import * as chat from "./chat";
import { guaranteeBehind } from "./guarantee-behind";
import * as parent from "./parent";
import * as sessions from "./sessions";
import * as who from "./people";
import * as school from "./school";
import * as scores from "./scores";
import * as student from "./student";
import * as tutor from "./tutor";

type Readers = Partial<Record<MailId, Reader | LateReader>>;
export const READERS: Readers = {
  "student/welcome-free": student.welcomeFree,
  "student/level-check-waiting": student.levelCheckWaiting,
  "student/level-check-done": student.levelCheckDone,
  "student/first-class": student.firstClass,
  "student/homework": student.homework,
  "student/skill-up": student.skillUp,
  "student/exam-done": student.examDone,
  "student/week": student.week,
  "student/come-back": student.comeBack,
  "student/missed-session": student.missedSession,
  "student/missed-class": sessions.missedClass,
  "student/tutor-absent": sessions.studentTutorAbsent,
  "student/own-canceled": sessions.studentOwnCanceled,
  "student/own-added": sessions.studentOwnAdded,
  "student/own-missed": sessions.studentOwnMissed,
  "student/sat-week": student.satWeek,
  "student/sat-eve": student.satEve,
  "student/sat-done": student.satDone,
  "student/scores-out": scores.studentScoresOut,
  "student/parent-asked": student.parentAsked,
  "student/chat-waiting": chat.studentChat,
  "student/announcement": chat.announced,
  "student/school-homework": school.schoolHomework,
  "student/school-ending": school.schoolEnding,
  "student/new-tutor": who.studentTutor,
  "student/seat-ended": who.seatEnds,
  "parent/chat-waiting": chat.parentChat,
  "parent/new-tutor": who.parentTutor,
  "parent/request-declined": who.declined,
  "parent/connected": parent.connected,
  "parent/guarantee-on": parent.guaranteeOn,
  "parent/guarantee-behind": guaranteeBehind,
  "parent/week": parent.week,
  "parent/exam-done": parent.examDone,
  "parent/hours-low": parent.hoursLow,
  "parent/tutor-absent": sessions.parentTutorAbsent,
  "parent/own-canceled": sessions.parentOwnCanceled,
  "parent/own-added": sessions.parentOwnAdded,
  "parent/own-missed": sessions.parentOwnMissed,
  "parent/sat-week": parent.satWeek,
  "parent/scores-out": scores.parentScoresOut,
  "tutor/welcome-tutor": tutor.welcomeTutor,
  "tutor/student-joined": tutor.studentJoined,
  "tutor/new-student": tutor.newStudent,
  "tutor/class-joined": who.classJoined,
  "tutor/student-left": who.tutorLost,
  "tutor/chat-paused": who.paused,
  "tutor/tutor-booked": tutor.booked,
  "tutor/tutor-moved": tutor.moved,
  "tutor/tutor-canceled": tutor.canceled,
  "tutor/move-kept": tutor.moveKept,
  "tutor/week-ahead": tutor.weekAhead,
  "tutor/status-due": tutor.statusDue,
  "tutor/student-slipping": tutor.studentSlipping,
  "tutor/chat-waiting": chat.tutorChat,
  "tutor/school-time-ends": school.schoolTimeEnds,
};

/** One run holds the cron no longer than this; the next one goes on from there. */
const LIMIT_MS = 15_000;
/** The most in one run, a few at a time. The provider takes ten requests a second from all of Karman together: a run
 *  asks for fewer, and leaves room for what goes out at the moment itself. */
const MOST = 100;
const AT_ONCE = 6;
const APART_MS = 130;

/** Every ten minutes; and again two minutes after a run that stopped at its most, for those who still wait. */
async function isTime(db: Run["db"], now: Date, on: readonly MailId[]): Promise<boolean> {
  if (now.getUTCMinutes() % 10 < 2) return true;
  if (!on.length) return false;
  const { count, error } = await db
    .from("mail_log")
    .select("key", { count: "exact", head: true })
    .in("mail", on)
    .gte("created_at", ago(now, 3 * 60_000));
  if (error) throw new Error(`mail log: ${error.message}`);
  return (count ?? 0) >= MOST / 2;
}

type Waiting = (Due | DueLater) & { id: MailId };

/** Without the ones already written to, or who stopped it: read together, so that a thousand old ones cost a run a
 *  few reads and never its whole time. */
async function unsent(db: Run["db"], all: readonly Waiting[]): Promise<Waiting[]> {
  const [said, stops] = await Promise.all([
    rowsOf<{ key: string }>(all.map(keyOf), (part, from, to) =>
      db.from("mail_log").select("key").in("key", part).order("key").range(from, to)
    ),
    rowsOf<{ user_id: string; mails: string[] | null }>(
      all.flatMap((w) => w.userId || []),
      (part, from, to) =>
        db
          .from("mail_stops")
          .select("user_id, mails")
          .in("user_id", part)
          .order("user_id")
          .range(from, to)
    ),
  ]);
  const gone = new Set(said.map((r) => r.key));
  const stopped = new Map(stops.map((r) => [r.user_id, r.mails ?? "all"] as const));
  return all.filter(
    (w) =>
      w.to &&
      !gone.has(keyOf(w)) &&
      !stopped.get(w.userId ?? "")?.includes(CLOSED) &&
      !(SWITCHED[w.id].stop && isStopped(stopped.get(w.userId ?? "") ?? [], w.id))
  );
}

/** The first of each email, then the second of each: a rush of one never holds up the others. */
const inTurns = (lists: readonly Waiting[][]): Waiting[] =>
  lists
    .flatMap((list) => list.map((w, turn) => ({ w, turn })))
    .sort((a, b) => a.turn - b.turn)
    .map(({ w }) => w);

export async function runMails(
  now: Date = new Date(),
  readers: Readers = READERS
): Promise<{ sent: number; failed: number }> {
  const count = { sent: 0, failed: 0 };
  const until = Date.now() + LIMIT_MS;
  const failed = (what: string, e: unknown) => {
    count.failed += 1;
    console.error(`[mail] ${what}`, e);
  };
  try {
    const db = untypedAdmin();
    const on = await mailsOn();
    if (!(await isTime(db, now, [...on.keys()]))) return count;
    const lists: Waiting[][] = [];
    await atOnce([...on], 4, async ([id, changedAt]) => {
      const read = readers[id];
      if (!read || Date.now() > until) return;
      try {
        const since = later(changedAt.toISOString(), ago(now, DAY));
        const due = await read({ db, now, since });
        lists.push(
          await unsent(
            db,
            due.map((d) => ({ ...d, id }))
          )
        );
      } catch (e) {
        failed(`${id} could not be read`, e);
      }
    });
    let next = 0;
    await atOnce(inTurns(lists).slice(0, MOST), AT_ONCE, async (w) => {
      const wait = next - Date.now();
      next = Math.max(next, Date.now()) + APART_MS;
      if (next > until) return;
      if (wait > 0) await new Promise((go) => setTimeout(go, wait));
      try {
        const mail = "write" in w ? await w.write() : w.mail;
        // nothing to say this time: not asked again at every run
        if (!mail) await markSaid({ id: w.id, about: w.about, userId: w.userId! });
        else if (await post({ ...w, mail })) count.sent += 1;
      } catch (e) {
        failed(`${w.id} was not sent`, e);
      }
    });
    // counts only: no names or addresses in the log
    if (count.sent || count.failed) console.info("[mail] run", count);
  } catch (e) {
    console.error("[mail] the switches could not be read", e);
  }
  return count;
}
