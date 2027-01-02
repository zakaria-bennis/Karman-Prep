// What the tutor portal draws, as plain data the server hands the page (src/app/tutor/_portal/).
// Read on the server by load.ts; the rules that turn raw rows into these are in rules.ts.
import type { Times } from "@/lib/attendance/rules";
import type { RecordingView } from "@/lib/recordings/rules";
import type { TutorFamily } from "@/lib/tutor-parent/model";
import type { ZoomGap } from "./no-transcript";
import type { Connection } from "@/lib/tutor-connections/health";
import type { Payout, PayRow } from "./pay";
import type { Stand } from "./stand";

/** A Karman tutor (cohort classes and Private students) or an affiliate tutor (their own students
 *  on a code). Each sees only what applies to them. */
export type TutorKind = "staff" | "affiliate";

/** What a student studies with this tutor. */
export type Track = "private" | "cohort" | "code";

/** Why a student is shown as slipping. Null: on track. */
export type Slip = "quiet" | "homework" | "classes" | null;

export interface RosterStudent {
  /** users.id */
  id: string;
  clerkId: string;
  name: string;
  first: string;
  track: Track;
  cohortId: string | null;
  /** When they joined that class. */
  joinedAt?: string;
  /** The predicted total, as on the student's own Progress page: null until two exams count. */
  predicted: number | null;
  /** Questions answered in the last 7 days. */
  week: number;
  /** When they last answered anything (ISO). */
  lastActive: string | null;
  /** Questions they flagged for the tutor, not yet answered. */
  flags: number;
  homeworkOpen: number;
  homeworkLate: number;
  /** Whether they have homework now. "off": none is set for them, since they are paused, refunded, away or
   *  finished (homework-list.ts). */
  homework: "none" | "has" | "off";
  slip: Slip;
  /** The day that began, when it has one. */
  slipFrom: string | null;
  /** The tutor marked them as away: the day they are back (YYYY-MM-DD). Never slipping until then. */
  away: string | null;
  /** Their next session with this tutor (ISO): Private, or an outside tutor's own. */
  nextAt: string | null;
  /** Their next SAT, today or ahead; null once it has passed. */
  testDate: string | null;
}

export interface TutorSession {
  /** bookings.id for a Private session, sessions.id for a class, tutor_own_sessions.id for an outside
   *  tutor's own. */
  id: string;
  kind: "private" | "class" | "own";
  start: string;
  end: string;
  minutes: number;
  /** The student, or the class's name. */
  who: string;
  studentId: string | null;
  cohortId: string | null;
  joinUrl: string | null;
  /** Cancelled sessions are kept out; this is scheduled, completed, no_show, not_held or unclear
   *  (attendance/rules.ts). */
  status: string;
  /** The parents' status went out (a class has none). */
  noteSent: boolean;
  /** Past its end, its tutor has ended it: Join goes (attendance/closed.ts). */
  closed?: boolean;
  /** An outside tutor's status they copied, or opened in their own email. */
  byHand?: "copy" | "mail" | null;
  /** Where it stands once it is over (a class). */
  stand?: Stand | null;
  /** The tutor asked an admin to move it (a Private session): the time they suggest, and whether the admin
   *  left it where it is. */
  asked?: { to: string; kept: boolean };
  /** Who was there and when, by Zoom (a Private session that is over). */
  came?: Times;
  /** Its recording (a Private session that was held; lib/recordings). */
  recording?: RecordingView;
}

/** Which open page saved a draft, and its how-manieth save: a page never writes over words it has not seen. */
export interface DraftMark {
  by: string;
  n: number;
}
/** A tutor's changes to a status not sent yet, each null when not touched. */
export interface OwnDraft extends DraftMark {
  text: string | null;
  homework: readonly string[] | null;
  /** The next session there was as they were written. Undefined: from before it was kept with them. */
  next?: NextSession | null;
  /** When the session was, as put right beside them (ISO). Null: as on the Schedule. Undefined: from before it was kept
   *  with them, so the hours in the words may be other ones. */
  at?: { start: string; minutes: number } | null;
}
/** The session after the one a status is about (ISO). */
export interface NextSession {
  id: string;
  start: string;
  end: string;
}
/** From Karman, opened in the tutor's own email, or copied. */
export type SentHow = "karman" | "mail" | "copy";
export interface OwnSent {
  at: string;
  /** Null: sent before the words were kept. */
  text: string | null;
  how: SentHow | null;
}

export interface TutorClass {
  id: string;
  name: string;
  memberIds: string[];
  status: string;
}

export interface FlaggedQuestion {
  id: string;
  questionId: string;
  studentId: string;
  note: string | null;
  at: string;
}

/** Messages from one student the tutor has not read. */
/** Who a student is, and no more: for one who is no longer on the roster. */
export type StudentName = Pick<RosterStudent, "id" | "clerkId" | "name" | "first">;

/** What is new to the tutor in a class's chat, or in its announcements. */
export interface UnreadClass {
  channelId: string;
  kind: "class" | "news";
  count: number;
  /** When the newest of it was written. */
  at: string;
}

export interface UnreadChat {
  studentId: string;
  count: number;
  last: string;
  at: string;
}

/** A student warned in chat, or whose chats with other students are paused (chat-marks.ts). */
export type ChatMark = {
  studentId: string;
  /** When it began: it names this warning or this pause, and no later one. */
  at: string;
} & (
  | { kind: "warned" }
  | { kind: "paused"; reason: import("@/lib/chat/standing-words").PauseReason }
);

/** A student whose SAT date moved past the one their Pro follows, waiting for this tutor's yes
 *  (src/lib/student/keep-pro-open.ts). Dates are YYYY-MM-DD. */
export interface ProAsk {
  /** users.id */
  studentId: string;
  /** Their SAT date now. */
  date: string;
  /** The date Pro stays open until, and whether that day is over. */
  until: string;
  over: boolean;
  /** Some of their Private hours are left, which keep Pro open by themselves. */
  hours: boolean;
}

/** What a Karman tutor sets up once. False: still to do. */
export interface TutorSetup {
  /** Cal.com connected, and the event students book chosen. */
  calendar: boolean;
  /** Stripe can pay them. */
  payouts: boolean;
}

export interface AffiliateSeats {
  code: string | null;
  used: number;
  limit: number;
  active: boolean;
  /** The plan's Stripe status (active, trialing, past_due, canceled), or null with no plan. */
  status: string | null;
  /** When the plan renews or ends (ISO), if known; after a failed payment, the day it stops unless paid. */
  renews: string | null;
  /** The last day of a plan the tutor has canceled (ISO): it won't renew. */
  ends?: string | null;
  /** The plan and seats could not be read: nothing here is known, so no "no plan" either. */
  unread?: boolean;
}

export type CalendarName = "google" | "microsoft";

/** An outside tutor's own calendar, kept as their Schedule is (src/lib/tutor-calendar/). */
export interface TutorCalendar {
  /** The ones set up on this server. */
  offered: CalendarName[];
  /** late: the provider isn't answering, and it is tried again. refused, deleted: the tutor connects again. */
  linked: {
    provider: CalendarName;
    account: string | null;
    state: "on" | "late" | "refused" | "deleted";
    /** The last question got no answer. */
    unsure?: boolean;
    /** When the provider last answered, and when a change last went there. */
    checkedAt?: string | null;
    sentAt?: string | null;
  } | null;
}

/** What an outside tutor wrote to parents about no session on their Schedule. */
export interface OwnLetter {
  id: string;
  studentId: string;
  at: string;
  text: string;
}

export interface TutorData {
  kind: TutorKind;
  name: string;
  first: string;
  isAdmin: boolean;
  /** Viewing as someone else (an admin): actions are refused. */
  readOnly: boolean;
  students: RosterStudent[];
  sessions: TutorSession[];
  /** Affiliate only: the last two weeks, the newest first. */
  letters?: OwnLetter[];
  classes: TutorClass[];
  flags: FlaggedQuestion[];
  /** Karman tutors only: students still in a class of theirs that is closed. They are on no list, and may
   *  still write. */
  closed?: StudentName[];
  /** Newest first; Karman tutors only (an affiliate tutor has no Chat). */
  unread: UnreadChat[];
  /** The same in the chats of their classes. */
  unreadClasses?: UnreadClass[];
  /** The parents who may write to this tutor (src/lib/tutor-parent): Karman tutors only; null when they could
   *  not be read. */
  families?: TutorFamily[] | null;
  /** Karman tutors only: absent for an outside tutor. */
  proAsks?: ProAsk[];
  /** The same: an outside tutor has no class chat, and is told nothing of it. */
  chatMarks?: ChatMark[];
  /** Null when it does not apply, or could not be read: nothing is then asked for on a guess. */
  setup: TutorSetup | null;
  /** Staff only. */
  /** `payouts` is null when they could not be read. */
  pay: { rate: number | null; rows: PayRow[]; payouts: Payout[] | null } | null;
  /** Affiliate only. */
  seats: AffiliateSeats | null;
  /** Affiliate only; absent or null while no calendar is set up on this server. */
  calendar?: TutorCalendar | null;
  /** Zoom and the calendars as last seen (src/lib/tutor-connections/); null when they could not be read. */
  connections?: Connection[] | null;
  /** The first-visit tour (tutor_settings): "new" until the welcome is answered, "offered" until the
   *  tour is finished (Account offers it), then "done". Unknown reads as done, so a failed read never
   *  puts the welcome over the page. */
  tour: "new" | "offered" | "done";
  /** Server time when read, so every "today" on the page agrees. */
  now: string;
}

/** One piece of homework, as the tutor sees it. */
export interface HomeworkRow {
  id: string;
  title: string;
  dueOn: string | null;
  state: "open" | "late" | "done";
  doneAt: string | null;
  /** When it was set (ISO). */
  setAt?: string;
  /** Set by this tutor's portal or the affiliate's, so the tutor may take it back. */
  mine: boolean;
}

/** Everything on one student's page, read by student.ts after the tutor's right to see them is
 *  checked. `student` and `skills` are in the student portal's own shapes, so its Mistake Log
 *  question view can draw their answers unchanged. */
export interface StudentView {
  id: string;
  clerkId: string;
  name: string;
  first: string;
  track: Track;
  cohortId: string | null;
  testDate: string | null;
  student: import("@/app/dashboard/student/_portal/progressData").Student;
  skills: import("@/app/dashboard/student/_portal/skills72").SkillFacts;
  /** The latest full-length exam, as the brief draws it. */
  exam: import("./brief").ExamGlance | null;
  /** What they missed on the full-length exams of the last two months, newest first, each exam a sitting
   *  of only its misses: gone through in session mode, and counted nowhere. */
  examMisses: import("@/app/dashboard/student/_portal/mistakeLogData").RealSitting[];
  /** What to teach next and the habits that cost points. Null: could not be read. */
  findings: import("./findings").Findings | null;
  /** What they flagged and nobody has answered, newest first, with each question as the Mistake Log
   *  draws it, however long ago it was. A flag whose question is gone has none. */
  flagged: {
    flag: FlaggedQuestion;
    /** Where they last answered it. Null: no answer of theirs was found. */
    from: Pick<
      import("@/app/dashboard/student/_portal/mistakeLogData").Asked,
      "mode" | "sessionName" | "number"
    > | null;
    question:
      | (import("@/app/dashboard/student/_portal/mistakeLogData").RealAnswer &
          import("@/app/dashboard/student/_portal/mistakeLogData").Words)
      | null;
  }[];
  /** The tutor's own private words on this student. */
  myNote: string;
  /** SAT dates on offer, and those the student holds (nearest first). */
  sat: { offered: string[]; chosen: string[] };
  /** The next lesson: the tutor's saved plan, or the brief's own three. */
  plan: import("./brief").PlanItem[];
  /** Minutes in each of the last eight weeks, Sunday to Saturday; the last is this week. */
  weeks: number[];
  brief: import("./rules").Brief;
  /** What the tutor said they would cover at this session (the last note's "Next time"). */
  promised: string | null;
  homework: HomeworkRow[];
  notes: { at: string; body: string }[];
  /** The last session held with this tutor, and the next one booked. */
  last: { id: string; at: string } | null;
  /** A Private session the tutor ended before the time it was booked to: until then it is the one Start opens. */
  ended?: string;
  next: {
    id: string;
    at: string;
    joinUrl: string | null;
    minutes?: number;
    /** What the family asked to work on when they booked it, and their line to the tutor. */
    asked?: { skills: string[]; note: string | null };
  } | null;
  /** Finished sessions still waiting for their parent note. */
  notesDue: { id: string; start: string }[];
  /** An outside tutor's student: the parents' address the tutor saved, whether Karman can email it from
   *  here, whether statuses are written from the tutor's Zoom transcripts, and the sessions of the last two
   *  weeks, the newest first, each with its status once Zoom's transcript wrote it. `next`: the first session that
   *  has not begun, which a status may promise; the student's own `next` may be the one it is about. */
  code?: {
    next: NextSession | null;
    /** The time zone the student's account has, which a status tells its times in. Null: not known. */
    zone: string | null;
    parentEmail: string;
    sends: boolean;
    zoom: boolean;
    /** What stands between their Zoom and its transcripts. Null: nothing. */
    gap: ZoomGap | null;
    held: {
      id: string;
      start: string;
      minutes: number;
      written: string | null;
      /** The tutor's own changes, not sent yet. */
      draft: OwnDraft | null;
      /** Null: not sent yet. */
      went: OwnSent | null;
    }[];
  };
}
