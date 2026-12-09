/*
 * What the parent portal is given, read on the server (view-server.ts) and handed to the page. Plain
 * data, safe on the client. Parents see counts, time, sessions, skill levels and one predicted score;
 * they never see a question, an answer or the Mistake Log (founder, 2026-11-07 and 2026-11-16).
 *
 * The pure parts live here too: the week in three lines and the one-word answer at the top of Home.
 */
import { dayKey } from "@/lib/student/streak";
import type { PlanId } from "@/lib/plans/catalog";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import type { FamilyMessage } from "./messages-model";
import type { GuaranteeStatus } from "./guarantee";
import type { PromiseStatus } from "./promise";
import type { DailyEmailChoice } from "./daily-email-schedule";
import type { InviteStatus } from "./student-invite-model";
import type { DailyReport } from "./daily-report-build";

/** The weekdays (0 is Sunday) of the last seven days, today last, as the practice log counts days:
 *  Central-time calendar days (src/lib/student/streak.ts, dayKey), whatever the parent's clock says. */
export function lastSevenWeekdays(nowMs: number): number[] {
  const noon = Date.parse(`${dayKey(nowMs)}T12:00:00Z`);
  return Array.from({ length: 7 }, (_, i) => new Date(noon - (6 - i) * 86_400_000).getUTCDay());
}

/** Said when an admin viewing as a parent tries to change something: viewing changes nothing. */
export const VIEWING_AS = "You're viewing as this parent, so nothing can be changed here.";

export const MAX_PARENTS = 4;

export interface ChildLite {
  id: string;
  firstName: string;
  name: string;
  /** Whether Private hours are offered for this student now: "open"; "sat-date" when their SAT date
   *  has passed (founder, 2026-12-08); "closed" on the Cohort (founder, 2026-12-02), on the SAT day
   *  itself and the half hour before it (no offer and no line), or when unsure.
   *  The checks checkout refuses with. */
  hours: "open" | "sat-date" | "closed";
}

export interface SessionView {
  id: string;
  kind: "1:1" | "Class";
  startsAt: string;
  endsAt: string;
  with: string | null;
  status: string;
  joinUrl: string | null;
  recordingUrl: string | null;
}

export interface WorkView {
  id: string;
  name: string;
  much: string;
  state: "todo" | "done" | "missing" | "closed";
  /** Days from today: 0 today, below 0 past. */
  from: number;
}

export interface ChatLine {
  id: string;
  /** Written by the student (right side, blue), else the tutor or the after-hours assistant. */
  mine: boolean;
  who: string;
  /** The words, or null for a photo or a shared question, which a parent never opens. */
  text: string | null;
  extra: "photo" | "question" | null;
  at: string;
}

export interface Payment {
  id: string;
  at: string;
  cents: number;
  label: string;
  receiptUrl: string | null;
  refunded: boolean;
}

export interface ChildView {
  id: string;
  firstName: string;
  name: string;
  planId: PlanId;
  planName: string;
  /** Cohort or Private: the guarantee and the tracker apply. */
  guaranteed: boolean;
  /** Private: Schedule and hours. */
  private: boolean;
  testDate: string | null;
  /** Progress, as the student's own portal works it out, with every answer left out. */
  student: Student;
  streak: number;
  today: { dailyDone: boolean; challengeDone: boolean };
  /** Skills at each level (0 not started to 3 proficient), by section. */
  skills: { section: "Reading and Writing" | "Math"; levels: [number, number, number, number] }[];
  /** The last exam's three costliest skills. */
  reinforce: string[];
  homework: WorkView[] | null;
  upcoming: SessionView[];
  past: SessionView[];
  hours: { total: number; used: number; booked: number; left: number } | null;
  notes: { id: string; from: string | null; body: string; at: string }[];
  tutor: string | null;
  chat: ChatLine[];
  thread: FamilyMessage[];
  guarantee: GuaranteeStatus | null;
  /** The guarantee's official start (official-start.ts): in, a sent report in review, none yet, or
   *  unknown (a read failed, so nothing is claimed). Null on a plan without the guarantee. */
  start: "in" | "review" | "none" | "unknown" | null;
  promise: PromiseStatus | null;
  billing: { status: string | null; canManage: boolean; payments: Payment[] };
  parents: { id: string; name: string; me: boolean }[];
  /** A daily report exists for this plan (Pro, Cohort, Private). */
  daily: boolean;
}

export interface ParentView {
  parent: { firstName: string | null; email: string | null; isAdmin: boolean };
  children: ChildLite[];
  child: ChildView | null;
  /** Paid Cohort seats this parent is on whose student is not connected to them: the student's
   *  link while they have no account (`path`), then whether they have been asked and not answered.
   *  `billingId` is set only for the parent who paid. Nothing of the student's work. */
  seats: { name: string | null; path: string | null; asked: boolean; billingId: string | null }[];
  settings: {
    dailyTime: DailyEmailChoice;
    zone: string;
    alerts: { lateHomework: boolean; missedSession: boolean };
  };
  invites: { id: string; status: InviteStatus; expiresAt: string; studentName: string | null }[];
  waiting: { studentFirstName: string; expiresAt: string }[];
  /** The open child's daily report, when the Day page is asked for and the plan has one. */
  day: { report: DailyReport; today: string } | null;
}

/** A paid seat whose student has no account yet: its own link brings the seat with it. While one
 *  waits, the plain "send a link" card stays away, because that link makes a free account with no
 *  seat (parent walk, 2026-12-01). */
export function seatLinkWaiting(seats: Pick<ParentView["seats"][number], "path">[]): boolean {
  return seats.some((s) => s.path !== null);
}

// ---------------------------------------------------------------- the week, worked out

export interface Week {
  minutes: number;
  days: number;
  questions: number;
  lastMinutes: number;
}

/** The last seven days of the student's own log, and the seven before. */
export function weekOf(student: Pick<Student, "log" | "days">): Week {
  const log = student.log ?? [];
  const span = (from: number, to: number) => log.filter((d) => d.day > from && d.day <= to);
  const now = span(student.days - 7, student.days);
  const before = span(student.days - 14, student.days - 7);
  return {
    minutes: now.reduce((n, d) => n + d.minutes, 0),
    days: now.filter((d) => d.questions > 0 || d.minutes > 0).length,
    questions: now.reduce((n, d) => n + d.questions, 0),
    lastMinutes: before.reduce((n, d) => n + d.minutes, 0),
  };
}

/** "2h 10m", "45m". */
export function duration(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m}m`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
}

/** The predicted score as the student's Progress page has it: two exams make a prediction. */
export function scoreOf(student: Pick<Student, "exams" | "now">): {
  now: number | null;
  change: number | null;
  first: number | null;
} {
  const exams = [...student.exams].sort((a, b) => a.day - b.day);
  if (!exams.length) return { now: null, change: null, first: null };
  if (exams.length < 2) return { now: null, change: null, first: exams[0].score };
  const now = student.now || exams[exams.length - 1].score;
  return { now, change: now - exams[0].score, first: exams[0].score };
}

export type Verdict = "on-track" | "attention" | "quiet" | "new";

/** The one answer at the top of Home. */
export function verdictOf(child: Pick<ChildView, "student" | "promise">): Verdict {
  if (child.promise && (child.promise.state === "lost" || child.promise.state === "attention"))
    return "attention";
  const week = weekOf(child.student);
  if (child.student.blank || (!child.student.exams.length && week.questions === 0)) return "new";
  return week.days >= 3 ? "on-track" : "quiet";
}

export const VERDICT: Record<Verdict, string> = {
  "on-track": "On track",
  attention: "Needs you",
  quiet: "Quiet",
  new: "Just starting",
};

/** The week in three lines, as a person would say it. */
export function weekStory(child: Pick<ChildView, "firstName" | "student" | "homework">): string[] {
  const name = child.firstName;
  const week = weekOf(child.student);
  const lines: string[] = [];
  lines.push(
    week.days === 0
      ? `${name} didn't practice in the last 7 days.`
      : `${name} practiced ${week.days} of the last 7 days, ${duration(week.minutes)} in all.`
  );
  const score = scoreOf(child.student);
  lines.push(
    score.now !== null
      ? score.change && score.change > 0
        ? `Predicted score ${score.now}, up ${score.change} since the first exam.`
        : score.change && score.change < 0
          ? `Predicted score ${score.now}, down ${-score.change} since the first exam.`
          : `Predicted score ${score.now}, level with the first exam.`
      : score.first !== null
        ? `First exam: ${score.first}. One more makes a prediction.`
        : "No full-length exam yet. The first sets the starting score."
  );
  const hw = child.homework;
  if (hw && hw.length) {
    const due = hw.filter((w) => w.from <= 0 && w.state !== "closed");
    const done = due.filter((w) => w.state === "done").length;
    const late = due.filter((w) => w.state === "missing").length;
    const next = hw.filter((w) => w.from > 0 && w.state === "todo").length;
    lines.push(
      due.length
        ? `${done} of ${due.length} homework done${late ? `, ${late} late` : ""}${next ? `. ${next} more coming.` : "."}`
        : `${next} homework ${next === 1 ? "piece" : "pieces"} coming up.`
    );
  } else {
    lines.push(
      week.questions
        ? `${week.questions} questions answered this week.`
        : "Nothing answered this week yet."
    );
  }
  return lines;
}
