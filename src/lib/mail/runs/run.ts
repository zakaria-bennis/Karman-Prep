import "server-only";
/*
 * Every ten minutes, from the every-2-minutes cron: for each email whose switch is on, reads who is due it and
 * sends to those not written to yet. An email that is off is not read for at all. Never throws. The ones about a
 * payment or a role go out at that moment instead (post.ts, postNow).
 */
import { mailsOn, post } from "../post";
import { untypedAdmin } from "@/lib/school/db";
import type { MailId } from "../switches";
import { DAY, ago, later, type Reader } from "./kit";
import * as chat from "./chat";
import * as parent from "./parent";
import * as sessions from "./sessions";
import * as who from "./people";
import * as student from "./student";
import * as tutor from "./tutor";

export const READERS: Partial<Record<MailId, Reader>> = {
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
  "student/scores-out": student.scoresOut,
  "student/parent-asked": student.parentAsked,
  "student/chat-waiting": chat.studentChat,
  "student/announcement": chat.announced,
  "student/new-tutor": who.studentTutor,
  "student/seat-ended": who.seatEnds,
  "parent/chat-waiting": chat.parentChat,
  "parent/new-tutor": who.parentTutor,
  "parent/request-declined": who.declined,
  "parent/connected": parent.connected,
  "parent/guarantee-on": parent.guaranteeOn,
  "parent/week": parent.week,
  "parent/exam-done": parent.examDone,
  "parent/hours-low": parent.hoursLow,
  "parent/tutor-absent": sessions.parentTutorAbsent,
  "parent/own-canceled": sessions.parentOwnCanceled,
  "parent/own-added": sessions.parentOwnAdded,
  "parent/own-missed": sessions.parentOwnMissed,
  "parent/sat-week": parent.satWeek,
  "parent/scores-out": parent.scoresOut,
  "tutor/welcome-tutor": tutor.welcomeTutor,
  "tutor/student-joined": tutor.studentJoined,
  "tutor/new-student": tutor.newStudent,
  "tutor/student-left": who.tutorLost,
  "tutor/chat-paused": who.paused,
  "tutor/tutor-booked": tutor.booked,
  "tutor/tutor-moved": tutor.moved,
  "tutor/tutor-canceled": tutor.canceled,
  "tutor/week-ahead": tutor.weekAhead,
  "tutor/status-due": tutor.statusDue,
  "tutor/student-slipping": tutor.studentSlipping,
  "tutor/chat-waiting": chat.tutorChat,
};

/** What a cancel must go out before: what was set in its place. */
const AFTER: Partial<Record<MailId, MailId>> = {
  "student/own-added": "student/own-canceled",
  "parent/own-added": "parent/own-canceled",
};
/** The same emails, each cancel right before what was set in its place, wherever a run begins in the list. */
export function cancelsFirst<T>(all: readonly (readonly [MailId, T])[]): (readonly [MailId, T])[] {
  const by = new Map(all);
  const out = new Map<MailId, T>();
  for (const [id, value] of all) {
    const first = AFTER[id];
    if (first && by.has(first)) out.set(first, by.get(first)!);
    out.set(id, value);
  }
  return [...out];
}

/** One run holds the cron no longer than this; the next one goes on from there. */
const LIMIT_MS = 15_000;
const MOST = 60;

export const isMailTick = (now: Date) => now.getUTCMinutes() % 10 < 2;

export async function runMails(
  now: Date = new Date(),
  readers: Partial<Record<MailId, Reader>> = READERS
): Promise<{ sent: number; failed: number }> {
  const count = { sent: 0, failed: 0 };
  if (!isMailTick(now)) return count;
  const until = Date.now() + LIMIT_MS;
  try {
    const on = await mailsOn();
    // cancels that could not be read: what was set in their place waits for the next run
    const unread = new Set<MailId>();
    for (const [id, changedAt] of cancelsFirst([...on])) {
      const read = readers[id];
      if (!read || unread.has(AFTER[id]!)) continue;
      if (Date.now() > until || count.sent >= MOST) break;
      try {
        const since = later(changedAt.toISOString(), ago(now, DAY));
        for (const due of await read({ db: untypedAdmin(), now, since })) {
          if (Date.now() > until || count.sent >= MOST) break;
          try {
            if (await post({ id, ...due })) count.sent += 1;
          } catch (e) {
            count.failed += 1;
            console.error(`[mail] ${id} was not sent`, e);
          }
        }
      } catch (e) {
        unread.add(id);
        count.failed += 1;
        console.error(`[mail] ${id} could not be read`, e);
      }
    }
    // counts only: no names or addresses in the log
    if (count.sent || count.failed) console.info("[mail] run", count);
  } catch (e) {
    console.error("[mail] the switches could not be read", e);
  }
  return count;
}
