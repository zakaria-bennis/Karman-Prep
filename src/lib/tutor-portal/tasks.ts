// What a tutor has to do now, the most pressing first (Today). Pure, so it is unit-tested
// (tasks.test.ts).
//   attend    a class began and nobody was marked
//   owed      the others Pay waits for attendance on, an older class or one this tutor leads no longer
//   workshop  a workshop they led is over, and its pay waits for their word on Pay that it was held
//   status    a session ended and the parents have not heard (a Karman tutor has 24 hours, NOTE_HOURS;
//             an outside tutor's own sessions have no deadline)
//   paused    a student's chats with other students are paused, until the tutor has reviewed them
//   warned    a student was warned in chat, until the tutor has read of it
//   parent    a parent wrote and has waited a day for an answer (src/lib/tutor-parent)
//   chat      a student wrote
//   flag      a student flagged a question
//   pro       a student's SAT date moved again: the tutor may keep Pro open until the new one
//   homework  students with none: one task for them all, done on the Homework page
//   fix       Zoom or a calendar stopped working and needs the tutor (tutor-connections/health.ts)
//   setup     the booking calendar and payouts, until they are connected
// A student who is slipping is not a task: nothing finishes it in one press, so Today lists them
// apart (slipping).
import { dayKeyIn } from "@/lib/daily-ten/day";
import { addDayKey } from "@/lib/dates/calendar-days";
import { zoneFor } from "@/lib/mail/session-at";
import { isOverdue, type TutorFamily } from "@/lib/tutor-parent/model";
import { toFix, type Connection } from "@/lib/tutor-connections/health";
import { byUrgency, statusLeft } from "./rules";
import type {
  ChatMark,
  FlaggedQuestion,
  ProAsk,
  RosterStudent,
  StudentName,
  TutorData,
  TutorSession,
  UnreadChat,
} from "./types";

const DAY = 86_400_000;
/** A class older than this is asked for only when its pay waits for it. */
const LOOK_BACK = 7 * DAY;
export type Task =
  | {
      kind: "attend" | "owed" | "workshop";
      id: string;
      session: Pick<TutorSession, "id" | "who" | "start">;
    }
  | { kind: "status"; id: string; session: TutorSession; left: number }
  | { kind: ChatMark["kind"]; id: string; student: RosterStudent; mark: ChatMark }
  | { kind: "parent"; id: string; family: TutorFamily }
  | { kind: "chat"; id: string; student: StudentName; chat: UnreadChat }
  | { kind: "flag"; id: string; student: RosterStudent; flag: FlaggedQuestion }
  | { kind: "pro"; id: string; student: RosterStudent; ask: ProAsk }
  | { kind: "homework"; id: string; students: RosterStudent[] }
  | { kind: "fix"; id: string; of: Connection }
  | { kind: "setup"; id: string; what: "calendar" | "payouts" };

/** The student's page ends a pause too, and names the same task (ChatPause.tsx). */
export const markId = (kind: ChatMark["kind"], clerkId: string, at: string) =>
  `${kind} ${clerkId} ${at}`;

/** The day homework is due, by the tutor's own clock: the day of the next session within two weeks, never
 *  today, else a week from now. */
export function dueFor(next: string | null, now: number, zone: string): string {
  const day = (ms: number) => dayKeyIn(new Date(ms), zoneFor(zone).timeZone);
  const today = day(now);
  if (next) {
    const at = Date.parse(next);
    if (at - now < 14 * DAY && day(at) > today) return day(at);
  }
  return addDayKey(today, 7);
}

export function tasksOf(
  data: Pick<
    TutorData,
    | "students"
    | "classes"
    | "sessions"
    | "flags"
    | "closed"
    | "unread"
    | "families"
    | "proAsks"
    | "chatMarks"
    | "setup"
    | "readOnly"
  > &
    Partial<Pick<TutorData, "pay">>,
  now: number,
  connections: readonly Connection[] = []
): Task[] {
  const by = new Map(data.students.map((s) => [s.id, s]));
  const tasks: Task[] = [];
  // begun, not older than a week, with someone to mark, and nobody marked
  for (const s of data.sessions)
    if (
      s.kind === "class" &&
      !s.marked &&
      Date.parse(s.start) <= now &&
      now - Date.parse(s.start) < LOOK_BACK &&
      (data.classes.find((c) => c.id === s.cohortId)?.memberIds.length ?? 0) > 0
    )
      tasks.push({ kind: "attend", id: `attend ${s.id}`, session: s });
  // the newest first, as on Pay
  for (const r of data.pay?.rows ?? [])
    if (r.attend && !tasks.some((x) => x.id === `attend ${r.id}`))
      tasks.push({
        kind: "owed",
        id: `attend ${r.id}`,
        session: { id: r.id, who: r.who, start: r.start },
      });
  for (const r of data.pay?.rows ?? [])
    if (r.sayHeld)
      tasks.push({
        kind: "workshop",
        id: `workshop ${r.id}`,
        session: { id: r.id, who: r.who, start: r.start },
      });
  tasks.push(
    ...data.sessions
      .flatMap((s): Extract<Task, { kind: "status" }>[] => {
        const left = statusLeft(s, now);
        return left === null ? [] : [{ kind: "status", id: `status ${s.id}`, session: s, left }];
      })
      .sort((a, b) => byUrgency(a.left, b.left))
  );
  for (const of of toFix(connections)) tasks.push({ kind: "fix", id: `fix ${of.service}`, of });
  // a pause first: that student is waiting on the tutor
  for (const kind of ["paused", "warned"] as const)
    for (const mark of data.chatMarks ?? []) {
      const student = by.get(mark.studentId);
      if (student && mark.kind === kind)
        tasks.push({ kind, id: markId(kind, student.clerkId, mark.at), student, mark });
    }
  // the longest wait first; it stays until it is answered, however old
  tasks.push(
    ...(data.families ?? [])
      .filter((f) => isOverdue(f.waitingSince, now))
      .sort((a, b) => a.waitingSince!.localeCompare(b.waitingSince!))
      .map((family) => ({
        kind: "parent" as const,
        id: `parent ${family.parentId} ${family.studentId} ${family.waitingSince}`,
        family,
      }))
  );
  for (const chat of data.unread) {
    const student = by.get(chat.studentId) ?? data.closed?.find((s) => s.id === chat.studentId);
    if (student) tasks.push({ kind: "chat", id: `chat ${student.id} ${chat.at}`, student, chat });
  }
  for (const flag of data.flags) {
    const student = by.get(flag.studentId);
    if (student) tasks.push({ kind: "flag", id: `flag ${flag.id}`, student, flag });
  }
  for (const ask of data.proAsks ?? []) {
    const student = by.get(ask.studentId);
    if (student) tasks.push({ kind: "pro", id: `pro ${student.id} ${ask.date}`, student, ask });
  }
  const without = data.students.filter((s) => s.homework === "none");
  if (without.length) tasks.push({ kind: "homework", id: "homework", students: without });
  const setup = data.setup
    ? (["calendar", "payouts"] as const)
        .filter((what) => !data.setup![what])
        .map((what): Task => ({ kind: "setup", id: `setup ${what}`, what }))
    : [];
  // with nothing on yet, setting up is the work
  return data.sessions.length === 0 ? [...setup, ...tasks] : [...tasks, ...setup];
}
