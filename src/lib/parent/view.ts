/*
 * What the parent portal is given, read on the server (view-server.ts) and handed to the page. Plain
 * data, safe on the client. Parents see counts, time, sessions, skill levels and one predicted score;
 * they never see a question, an answer or the Mistake Log (founder, 2026-11-07 and 2026-11-16).
 *
 * The pure parts live here too: the predicted score as Home and Progress show it.
 */
import type { ParentChoice } from "@/lib/mail/parent-choices";
import type { Times } from "@/lib/attendance/rules";
import type { RecordingView } from "@/lib/recordings/rules";
import type { PlanId } from "@/lib/plans/catalog";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import type { RealSchedule } from "@/lib/portal/schedule";
import type { FamilyMessage } from "./messages-model";
import type { GuaranteeStatus } from "./guarantee";
import type { Standing as ProStanding } from "@/lib/pro-guarantee/rules";
import type { PromisePlan, PromiseStatus } from "./promise";
import type { DailyEmailChoice } from "./daily-email-schedule";
import type { InviteStatus } from "./student-invite-model";
import type { DailyReport } from "./daily-report-build";
import type { DayView } from "./today";
import type { Raised } from "@/lib/skills/moves";
import type { TutorParentLine } from "@/lib/tutor-parent/model";

/** Said when an admin viewing as a parent tries to change something: viewing changes nothing. */
export const VIEWING_AS = "You're viewing as this parent, so nothing can be changed here.";

export const MAX_PARENTS = 4;

export interface ChildLite {
  id: string;
  firstName: string;
  name: string;
  /** Whether Private hours are offered for this student now: "open"; "asked" while their school's time runs,
   *  or when that could not be read: never offered, only sold to a parent who came to buy them (?buy=); "sat-date" when their SAT date
   *  has passed (founder, 2026-12-08); "cohort" on the Cohort (founder, 2026-12-02); "closed" on the SAT day
   *  itself and the half hour before it (no offer and no line), or when unsure.
   *  The checks checkout refuses with. */
  hours: "open" | "asked" | "sat-date" | "cohort" | "closed";
}

export interface SessionView {
  id: string;
  kind: "1:1" | "Class";
  startsAt: string;
  endsAt: string;
  with: string | null;
  status: string;
  /** A missed class made up at a workshop. */
  madeUp?: boolean;
  /** Who was there and when, by Zoom (a 1:1 session that is over). */
  came?: Times;
  recording?: RecordingView;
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
  /** Paid for a running Pro plan, whose own billing rows list it already. */
  pro?: boolean;
}

export interface ChildView {
  id: string;
  firstName: string;
  name: string;
  planId: PlanId;
  planName: string;
  /** The Cohort they bought is off until its payment is settled (class-seat.ts, cohortPaused). */
  paused?: boolean;
  /** A Cohort seat that has not opened yet, and when it does (null: its class has no day yet). */
  cohortOpens?: { at: string | null; full?: true };
  /** Who gives the plan and until when, or the last day of a canceled one (plan-held.ts). */
  planHeld?: string;
  /** The SAT moved past the date Pro follows: how long Pro stays open, and who can keep it going. */
  proUntil?: string;
  /** Cohort or Private: the guarantee and the tracker apply. */
  guaranteed: boolean;
  /** Private: Schedule and hours. */
  private: boolean;
  testDate: string | null;
  /** Progress, as the student's own portal works it out, with every answer left out. */
  student: Student;
  /** Today's work and the week so far (today.ts), as the student's own Today page has it. */
  day: DayView;
  /** Skills at each level (from Not started to Platinum), by section; `begun`, how many of those at level 0 are in
   *  progress. */
  skills: { section: "Reading and Writing" | "Math"; levels: number[]; begun: number }[];
  /** The skills that became Platinum and still are, newest first, with the day each did. */
  raised: Raised[];
  /** How many skills were Platinum at the end of each day of the student's log, today last. */
  proficient: number[];
  /** What they are working on now: the study plan's skills for the week, or the three that cost the most
   *  on the last exam. Each with what it asks, in plain words. */
  working: { name: string; means: string }[];
  /** The next full-length exam on the student's own plan: the day it is due and which one it is. */
  exam: { due: string; name: string } | null;
  upcoming: SessionView[];
  past: SessionView[];
  hours: { total: number; used: number; booked: number; left: number } | null;
  /** Private: what booking, moving and canceling in the tutor's calendar need. */
  booking: RealSchedule | null;
  notes: { id: string; from: string | null; body: string; at: string }[];
  tutor: string | null;
  chat: ChatLine[];
  /** The first name of the tutor this parent writes to now; null with none (not matched yet, or the Cohort was
   *  refunded): then they write to Karman support. */
  writesTo: string | null;
  /** This parent's own conversation with the tutor. */
  letters: TutorParentLine[];
  /** This parent's own conversation with Karman support. */
  thread: FamilyMessage[];
  guarantee: GuaranteeStatus | null;
  /** A student paying for Pro: where the Pro guarantee stands (pro-guarantee/rules.ts), the same
   *  counts the student sees. Null for everyone else. */
  pro: ProStanding | null;
  /** The guarantee's official start (official-start.ts): in, a sent report in review, none yet, or
   *  unknown (a read failed, so nothing is claimed). Null on a plan without the guarantee. */
  start: "in" | "review" | "none" | "unknown" | null;
  /** Why the start is in review (official-start.ts, reviewWhy): only "report" may say a score report
   *  was sent. Null unless start is "review". */
  startWhy: "report" | "placement" | "voided" | null;
  promise: PromiseStatus | null;
  /** A Cohort paid for after its first class: no guarantee, and its page says so (guarantee/first-class.ts). */
  late?: true;
  /** The plan that guarantee is of: it stays for the claim once the plan has ended. */
  promisePlan: PromisePlan | null;
  /** The claim the student sent, and what came of it in words. */
  claim: { status: "submitted" | "approved" | "refused"; say: string } | null;
  /** `renewing`: a Pro plan is running, or its failed payment is being tried again. */
  billing: {
    status: string | null;
    renewing: boolean;
    canManage: boolean;
    payments: Payment[];
    /** The Cohort payments still to come, to the parent who pays them. */
    toCome?: string;
    /** "For the May 1 SAT. Classes start the week of March 1." A paid seat not in a class yet. */
    classWords?: string;
    /** What became of the Pro plan this parent paid for, once a package or a seat took its place. */
    ended?: string;
    /** This parent paid for the Cohort seat. */
    paysSeat?: true;
    /** The seat those payments are for, whose card is its own. */
    seatId?: string;
    /** The last day of a plan that was canceled or never renews. */
    endsAt?: string | null;
    /** The plan is 12 months, paid once. */
    once?: true;
    /** In the free days: the day of the first payment. */
    firstAt?: string;
  };
  /** A child on Free: the page where this parent can start Pro for them (/join/pay). Null while their school or an
   *  outside tutor gives them Karman (school/offers.ts). */
  pay: string | null;
  parents: { id: string; name: string; me: boolean }[];
  /** A daily report exists for this plan (Pro, Cohort, Private). */
  daily: boolean;
  /** The parts whose read failed: each screen says so where the part would be, never "nothing". */
  failed: ChildPart[];
}

/** A payment for a Cohort seat. */
export interface SeatReceipt {
  id: string;
  at: string;
  cents: number;
  url: string | null;
}

/** A part of the child's view that is read on its own and may fail on its own. */
export type ChildPart =
  | "letters"
  | "progress"
  | "day"
  | "raised"
  | "sessions"
  | "hours"
  | "notes"
  | "chat"
  | "messages"
  | "billing"
  | "guarantee"
  | "parents";

export interface ParentView {
  parent: { firstName: string | null; email: string | null; isAdmin: boolean };
  children: ChildLite[];
  child: ChildView | null;
  /** Paid Cohort seats this parent is on whose student is not connected to them: the student's
   *  link while they have no account (`path`), then whether they have been asked and not answered.
   *  `billingId` is set only for the parent who paid. Nothing of the student's work. */
  seats: {
    name: string | null;
    path: string | null;
    asked: boolean;
    billingId: string | null;
    /** What is still to come after a deposit. */
    toCome?: string | null;
    deposit?: boolean;
    /** Which SAT it is for and when its classes start. */
    classWords?: string;
  }[];
  /** The time zone kept with the parent's account, null until one is (useKeepZone.ts). */
  timeZone: string | null;
  settings: {
    dailyTime: DailyEmailChoice;
    alerts: { lateHomework: boolean; missedSession: boolean };
    /** The emails with their own switch that this parent turned off. */
    mailsOff: ParentChoice[];
  };
  invites: {
    id: string;
    status: InviteStatus;
    createdAt: string;
    /** Who the parent said it is for. */
    label: string | null;
  }[];
  waiting: { id: string; studentFirstName: string; sentAt: string }[];
  /** Students who said no lately, by the name the parent knows. */
  refused: { id: string; name: string | null }[];
  /** The open child's daily report, when the Day page is asked for and the plan has one. "failed" when it
   *  could not be read. */
  day: { report: DailyReport; today: string; work: DayView } | "failed" | null;
  /** The parent's own choices, seats or sent links could not be read. */
  failed: ("settings" | "seats" | "links")[];
}

/** What each child is called where they stand side by side: the first name, the whole name when two share the first, and
 *  a number after it when they share that too. */
export function childLabels(
  all: readonly Pick<ChildLite, "id" | "firstName" | "name">[]
): Map<string, string> {
  const whole = new Set(all.map((c) => c.firstName)).size < all.length;
  return new Map(
    all.map((c, i) => {
      if (!whole) return [c.id, c.firstName];
      const same = all.filter((x) => x.name === c.name).length > 1;
      const n = all.slice(0, i + 1).filter((x) => x.name === c.name).length;
      return [c.id, same ? `${c.name} ${n}` : c.name];
    })
  );
}

/** A paid seat whose student has no account yet: its own link brings the seat with it. While one
 *  waits, the plain "send a link" card stays away, because that link makes a free account with no
 *  seat (parent walk, 2026-12-01). */
export function seatLinkWaiting(seats: Pick<ParentView["seats"][number], "path">[]): boolean {
  return seats.some((s) => s.path !== null);
}

/** The predicted score as the student's Progress page has it: two exams make a prediction. */
export function scoreOf(student: Pick<Student, "exams" | "now">): {
  now: number | null;
  first: number | null;
} {
  const exams = [...student.exams].sort((a, b) => a.day - b.day);
  if (!exams.length) return { now: null, first: null };
  if (exams.length < 2) return { now: null, first: exams[0].score };
  const now = student.now || exams[exams.length - 1].score;
  return { now, first: exams[0].score };
}
