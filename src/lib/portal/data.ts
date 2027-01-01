/*
 * What the student portal is given about the signed-in student, read on the server by
 * `loadPortalData` (load.ts) and handed to the page. Each screen reads its part through
 * `usePortalData` (src/app/dashboard/student/_portal/portalData.tsx). Plain data, safe on the client.
 *
 * Screens are wired one at a time (founder, 2026-11-21); a screen with no part here yet still
 * shows its stand-ins.
 */
import type { PlanEndWord } from "./plan-word";
import type { SchoolEnding } from "@/lib/school/ending";
import type { ClaimPlan } from "@/lib/plans/claim-window";
import type { ClassMeeting } from "@/lib/school/homework";
import type { ProGuaranteeView } from "@/lib/pro-guarantee/store";
import type { PlanId } from "@/lib/plans/catalog";
import type { SkillFacts } from "@/app/dashboard/student/_portal/skills72";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import type { RealSitting } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { Earlier } from "./mistakes";
import type { Ledger } from "./still-missed";
import type { RealHomework, RealWorkshop } from "./homework";
import type { ChallengeCounts } from "./challenge-counts";
import type { RealRewards } from "./rewards";
import type { RealSchedule } from "./schedule";
import type { GeneratedAdminView } from "@/lib/generator/admin";
import type { EntryState } from "@/lib/score-reports/rules";
import type { LessonProgress } from "@/lib/lessons/place";
import type { BegunMap } from "./begun";

/** The portal's three menus (src/app/dashboard/student/_portal/plans.ts). */
export type PortalPlan = "practice" | "cohort" | "private";

/** A part of the portal whose read failed on the server: its screen says it didn't load, never
 *  that there is nothing (sweep, 2026-12-09). */
export type Unread = "progress" | "mistakes" | "rewards" | "homework" | "schedule";

/** A student's sittings once read, and whether the read failed. */
export interface SittingsRead {
  sittings: readonly RealSitting[];
  failed: boolean;
  /** Where the sittings before these start, for the log to ask for them; null with none. */
  earlier?: Earlier | null;
  /** Every mistake there is, however old: the log's and a skill page's counts. */
  mistakes?: Ledger;
}

export interface PortalData {
  /** The signed-in student's id, as the server knows it: an activity kept for a reload belongs to it
   *  (play/resume.ts). */
  viewer: string;
  plan: PortalPlan;
  /** The exact plan (Free, Pro, a school seat...): the menus share three shapes, the locks
   *  do not. */
  planId: PlanId;
  /** A Cohort seat that has not opened yet, and when it does (null: its class has no day yet). */
  cohortOpens?: { at: string | null; full?: true };
  /** Waiting for a class: the first class day of the Cohort they bought (YYYY-MM-DD), still ahead. */
  classStarts?: string;
  /** The student has had a plan before, so Pro is offered at its price, with no free trial. */
  hadPlan?: true;
  /** Their own Pro is off until its failed payment is paid. */
  proOverdue?: true;
  /** Their Pro comes from an outside tutor's code: their parent has the parent portal, and nothing is sold to either, in
   *  Settings, Guarantee too, but for the locked workshop's sheet (school/offers.ts). */
  proFromTutor?: true;
  /** A plan of theirs ended, and they have not put the word away (plan-word.ts). */
  planEnd?: PlanEndWord;
  /** That Cohort had no guarantee, or it could not be read (plan-facts.ts). */
  noGuarantee?: true;
  /** What the plan opens right now (src/lib/assembler/plan-gate.ts): questions left on Free (null
   *  with no limit), how many that plan holds, and the hardest level open. */
  access: { questionsLeft: number | null; questionLimit: number | null; maxDifficulty: number };
  firstName: string | null;
  email: string | null;
  /** First and last name, as the menu shows it. */
  name: string;
  /** The SAT date the student entered (YYYY-MM-DD), if any. */
  testDate: string | null;
  /** The official SAT dates still to come (YYYY-MM-DD), from the `sat_dates` table. */
  satDates: string[];
  /** The choices the student made in Settings, kept with the account (student_settings.prefs). The
   *  portal reads the keys it knows and ignores the rest. */
  prefs: Record<string, unknown>;
  /** Whether the student has seen the portal's welcome (student_settings.welcomed_at). */
  welcomed: boolean;
  /** Onboarding could not place them with a tutor or cohort yet: "We're matching you with a tutor". */
  placementPending: boolean;
  /** Whether today's Daily 10 and challenge are done, and whether any finished task has kept the streak
   *  today (null when that could not be read: no streak is shown then). `own`: the student's own
   *  today, by which the page turns over (src/lib/student/own-day.ts). `shared`: the Challenge's day, the
   *  same for everyone (Central). */
  today: {
    dailyDone: boolean;
    challengeDone: boolean;
    kept: boolean | null;
    own?: { day: string; zone: string };
    shared?: string;
  };
  /** The time zone kept with the account, null until one is (useKeepZone.ts). */
  timeZone?: string | null;
  /** Workshops coming up, for the Library. */
  workshops: RealWorkshop[];
  /** Each of the skills: the student's level (0 to 3) and the questions behind it. */
  skills: SkillFacts;
  /** Progress and the Mistake Log: exams, the test date and a log of every day. */
  student: Student;
  /** The student's past sittings, when they follow the page (speed pass, 2026-12-27): the questions of
   *  the Mistake Log as they were asked, several hundred KB for a student who has practised. On the
   *  student's own portal they are left out of `student` and sent behind the first screen, which no
   *  longer waits for them; `failed` is the Mistake Log's "didn't load". Everywhere else (a parent's or
   *  tutor's view, the emails) the sittings stay in `student` and this is absent. Never rejects. */
  sittingsLater?: Promise<SittingsRead>;
  /** Homework, for Cohort and Private students, and a student a teacher or tutor can set
   *  work for. */
  homework: RealHomework | null;
  /** In a school class or on a tutor's roster, so work can be set for them: the menu then has a
   *  Homework tab (plans.ts, menuOf). */
  givenWork: boolean;
  /** Their school classes that meet on Zoom, each with its link and times. */
  meetings?: ClassMeeting[];
  /** They sit in a school's class. */
  inSchool?: boolean;
  /** Their school's time is nearly over, and they have no plan of their own: said on Today until put away. */
  schoolEnding?: SchoolEnding | null;
  /** An outside tutor's student, or one whose tutor is gone with homework still open: the menu has Homework
   *  too, and they land on it while anything is `due` (plans.ts, menuOf). */
  outsideTutor?: { due: boolean };
  /** On Free or Pro, placed in a class by an admin (student/context.ts, placedInClass): the menu then has
   *  the class's Homework and Chat (plans.ts, menuOf). Absent for everyone else. */
  inClass?: boolean;
  /** Their Cohort was refunded (student/context.ts). "closed": Chat is on no menu, and an old link to it says it
   *  closed. "open": placed in a class again by an admin, so Chat is on their menu. */
  refundedChat?: "closed" | "open";
  /** The one streak: days with a finished task (src/lib/student/streak.ts), and the longest. */
  streak: number;
  bestStreak: number;
  /** The missed day (YYYY-MM-DD) the week's free one kept the streak through, the first time it ever does: Today
   *  introduces it (flame/FreeDay.tsx). Null at any other time. */
  freeDay?: string | null;
  /** Schedule, for Private students. Null too when it could not be read (`unread`). */
  schedule: RealSchedule | null;
  rewards: RealRewards;
  /** What only the characters' challenges count. All none in anyone's view but the student's own. */
  challenges: ChallengeCounts;
  /** Only for an admin (checked on the server): live practice questions per skill, original and
   *  generated, and whether the sitewide switch hides generated ones. Absent for every student. */
  generatedAdmin?: GeneratedAdminView | null;
  /** The last full-length exam's Reinforce skills (the three costliest): Homework suggests them. */
  reinforce: { skillId: string; name: string; points: number }[];
  /** Cohort and Private: the way in (a score report or the placement exam). Null on other plans. */
  entry: EntryState | null;
  /** The Pro guarantee (pro-guarantee/store.ts): where a paying Pro student stands. Absent or not
   *  covered for everyone else. */
  proGuarantee?: ProGuaranteeView | null;
  /** On the Cohort, or held a Cohort purchase that was never refunded: shows the Settings
   *  Scholarship folder after the plan ends (visibility only; plans/claim-window.ts). */
  heldCohort?: boolean;
  /** A Cohort or Private purchase whose guarantee may still be claimed, after its plan ended: keeps the
   *  Settings Guarantee folder (plans/claim-window.ts). */
  claimPlan?: ClaimPlan | null;
  /** After those days: a claim was sent, or a report in time for one, so the folder stays (guarantee/claim-store.ts). */
  guaranteeStays?: boolean;
  /** Where the student is in each lesson they have opened, by lesson id. */
  lessons?: Record<string, LessonProgress>;
  /** What they started and have not finished: today's Daily 10, sets, reviews and the level check. */
  begun?: BegunMap;
  /** The parts whose read failed (absent when everything was read). */
  unread?: Unread[];
}
