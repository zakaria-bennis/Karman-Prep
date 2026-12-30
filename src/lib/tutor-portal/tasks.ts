// What a tutor has to do now, the most pressing first (Today). Pure, so it is unit-tested
// (tasks.test.ts).
//   attend    a class began and nobody was marked
//   status    a session ended and the parents have not heard (a Karman tutor has 24 hours, NOTE_HOURS;
//             an outside tutor's own sessions have no deadline)
//   paused    a student's chats with other students are paused, until the tutor has reviewed them
//   warned    a student was warned in chat, until the tutor has read of it
//   parent    a parent wrote and has waited a day for an answer (src/lib/tutor-parent)
//   chat      a student wrote
//   flag      a student flagged a question
//   pro       a student's SAT date moved again: the tutor may keep Pro open until the new one
//   homework  a student, or most of a class, has none open: a set is suggested, the tutor confirms
//   fix       Zoom or a calendar stopped working and needs the tutor (tutor-connections/health.ts)
//   setup     the booking calendar and payouts, until they are connected
// A student who is slipping is not a task: nothing finishes it in one press, so Today lists them
// apart (slipping).
import { isOverdue, type TutorFamily } from "@/lib/tutor-parent/model";
import { toFix, type Connection } from "@/lib/tutor-connections/health";
import { homeworkFrom, type ClassFinding, type Findings } from "./findings";
import { noteDue } from "./rules";
import type {
  ChatMark,
  FlaggedQuestion,
  ProAsk,
  RosterStudent,
  TutorData,
  TutorSession,
  UnreadChat,
} from "./types";

const DAY = 86_400_000;
/** Anything older than this is left alone: it is no longer today's work. */
const LOOK_BACK = 7 * DAY;
/** The most students homework is suggested for at once. */
export const OFFERS_MAX = 6;

/** A skill to set, with why where one student is meant. */
export interface OfferSkill {
  id: string;
  name: string;
  section: string;
  says?: string;
}

export type Task =
  | { kind: "attend"; id: string; session: TutorSession }
  | { kind: "status"; id: string; session: TutorSession; left: number }
  | { kind: ChatMark["kind"]; id: string; student: RosterStudent; mark: ChatMark }
  | { kind: "parent"; id: string; family: TutorFamily }
  | { kind: "chat"; id: string; student: RosterStudent; chat: UnreadChat }
  | { kind: "flag"; id: string; student: RosterStudent; flag: FlaggedQuestion }
  | { kind: "pro"; id: string; student: RosterStudent; ask: ProAsk }
  | {
      kind: "homework";
      id: string;
      who: string;
      to: { clerkId: string } | { cohortId: string };
      skills: OfferSkill[];
      /** YYYY-MM-DD */
      dueOn: string;
    }
  | { kind: "fix"; id: string; of: Connection }
  | { kind: "setup"; id: string; what: "calendar" | "payouts" };

/** The student's page ends a pause too, and names the same task (ChatPause.tsx). */
export const markId = (kind: ChatMark["kind"], clerkId: string, at: string) =>
  `${kind} ${clerkId} ${at}`;

const local = (ms: number) => {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** The day homework is due: the day of the next session within two weeks, never today, else a week
 *  from now. */
export function dueFor(next: string | null, now: number): string {
  if (next) {
    const at = Date.parse(next);
    if (at - now < 14 * DAY && local(at) > local(now)) return local(at);
  }
  return local(now + 7 * DAY);
}

const NOBODY: ReadonlySet<string> = new Set();

/** Whom to read the findings of, for the homework to suggest: students and classes with none open. `skip`:
 *  students (users.id) given theirs since the page was read, or with nothing to suggest, so the next ones
 *  move up; `more` is how many still wait behind the ones offered. */
export function offersFor(
  data: Pick<TutorData, "students" | "classes" | "sessions">,
  now: number,
  skip: ReadonlySet<string> = NOBODY
) {
  const soon = (s: RosterStudent) => (s.nextAt ? Date.parse(s.nextAt) : Infinity);
  const waiting = data.students
    .filter((s) => !s.cohortId && s.homeworkOpen === 0 && !skip.has(s.id))
    // two with no session are both at Infinity, and one less the other is no number
    .sort((a, b) => (soon(a) === soon(b) ? 0 : soon(a) - soon(b)));
  const students = waiting.slice(0, OFFERS_MAX);
  const classes = data.classes.filter((c) => {
    const members = data.students.filter((s) => c.memberIds.includes(s.id));
    const none = members.filter((m) => m.homeworkOpen === 0).length;
    const running = data.sessions.some(
      (s) => s.cohortId === c.id && Math.abs(Date.parse(s.start) - now) < 14 * DAY
    );
    return running && members.length > 0 && none * 2 > members.length;
  });
  return { students, classes: classes.slice(0, 4), more: waiting.length - students.length };
}

export function tasksOf(
  data: Pick<
    TutorData,
    | "students"
    | "classes"
    | "sessions"
    | "flags"
    | "unread"
    | "families"
    | "proAsks"
    | "chatMarks"
    | "setup"
    | "readOnly"
  >,
  now: number,
  found: {
    students: Readonly<Record<string, Findings | null>>;
    classes: Readonly<Record<string, ClassFinding[] | null>>;
  },
  connections: readonly Connection[] = [],
  skip: ReadonlySet<string> = NOBODY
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
  tasks.push(
    ...data.sessions
      .flatMap((s): Extract<Task, { kind: "status" }>[] => {
        if (s.kind === "class" || s.status === "no_show") return [];
        const left = noteDue(s.end, s.noteSent, now);
        return left === null || left < -LOOK_BACK
          ? []
          : [{ kind: "status", id: `status ${s.id}`, session: s, left }];
      })
      .sort((a, b) => a.left - b.left)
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
    const student = by.get(chat.studentId);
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
  const offers = offersFor(data, now, skip);
  for (const c of offers.classes) {
    const skills = (found.classes[c.id] ?? []).slice(0, 2);
    const next = data.sessions.find((s) => s.cohortId === c.id && Date.parse(s.start) > now);
    if (skills.length > 0)
      tasks.push({
        kind: "homework",
        id: `homework ${c.id}`,
        who: c.name,
        to: { cohortId: c.id },
        skills: skills.map(({ id, name, section }) => ({ id, name, section })),
        dueOn: dueFor(next?.start ?? null, now),
      });
  }
  for (const s of offers.students) {
    const f = found.students[s.clerkId];
    const skills = f ? homeworkFrom(f, []) : [];
    if (skills.length > 0)
      tasks.push({
        kind: "homework",
        id: `homework ${s.id}`,
        who: s.first,
        to: { clerkId: s.clerkId },
        skills: skills.map(({ id, name, section, says }) => ({ id, name, section, says })),
        dueOn: dueFor(s.nextAt, now),
      });
  }
  const setup = data.setup
    ? (["calendar", "payouts"] as const)
        .filter((what) => !data.setup![what])
        .map((what): Task => ({ kind: "setup", id: `setup ${what}`, what }))
    : [];
  // with nothing on yet, setting up is the work
  return data.sessions.length === 0 ? [...setup, ...tasks] : [...tasks, ...setup];
}
