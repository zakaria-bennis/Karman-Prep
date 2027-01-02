/*
 * Homework for a real Cohort or Private student, in the shape the Homework screen draws
 * (src/app/dashboard/student/_portal/homeworkData.ts): the work tutors assigned, today's Daily 10 and challenge,
 * the live classes on the calendar, and which week of the cohort it is. Read from the same places
 * the old Homework and Today pages read.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CalendarData } from "@/components/student-portal/calendar/load";
import type { Teacher, Workshop } from "@/lib/student/calendar";
import type { StudentContext } from "@/lib/student/context";
import { loadStudentHomework, type StudentHomeworkItem } from "@/lib/student/homework";
import { dayKey } from "@/lib/student/streak";
import { capital } from "@/lib/mail/mail";
import { dueWords, pieceLine } from "@/lib/school/piece";
import { SKILLS } from "@/app/dashboard/student/_portal/skills72";
import type { Kind, Sort, Work } from "@/app/dashboard/student/_portal/homeworkData";
import { sessionStarts } from "@/lib/exams/store";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import type { EntryState } from "@/lib/score-reports/rules";
import { FALLBACK_TIME_ZONE, hasSessions, sessionHold } from "@/lib/exams/start-rule";
import type { ExamOpens } from "./exam-hold";
import { between } from "./progress";
import { getsReviewSets } from "./review-set-rules";
import { studentSets } from "./review-sets";

/** A piece of work on its day: days from today (0 today, less than 0 past), and where it opens. */
export type RealWork = Work & {
  from: number;
  href: string | null;
  /** Done: the day it was done, in days from today. It can be before its due day. */
  doneFrom?: number;
};

export interface RealHomework {
  work: RealWork[];
  /** Live classes and 1:1 sessions ahead and just past: days from today, the time, the start. */
  classes: {
    from: number;
    time: string;
    at: number;
    joinUrl: string | null;
    /** A session one to one, booked or an outside tutor's own, drawn on the student's own clock: how long
     *  it is. A class has none. */
    minutes?: number;
    /** When it ends. */
    ends?: number;
  }[];
  dailyDone: boolean;
  challengeDone: boolean;
  /** The cohort's week now, and how many it has; a Private student has no count of weeks. */
  weekNow: number;
  weeks: number | null;
  /** A class or session is today, so no full-length exam is started today: the first day without
   *  one (YYYY-MM-DD, the student's own calendar). Null when today is free (lib/exams/start-rule.ts). */
  examOpensOn: string | null;
  /** The week's three exams are used: when the next one opens (exam-hold.ts). */
  examOpens?: ExamOpens | null;
  /** Whether the week's exam is done, as the guarantee counts its weeks (guarantee/exam-week.ts); null for a plan
   *  without one, while no week runs, or unread. */
  examDone?: boolean | null;
  /** The exam (its stored form) that is started and not handed in: its clock runs (exam-hold.ts). */
  examRuns?: number | null;
  /** The student's own study plan (src/lib/study-plan): no tutor sets this work. The day the next
   *  full-length exam is due (YYYY-MM-DD), which one it is (its stored form; null when it is not known
   *  or every exam is taken), and the names of the week's focus skills. */
  plan?: { examDue: string | null; examForm: number | null; focus?: string[] };
  /** The tutor's work or review sets could not be read: Homework says so, never "Nothing due". */
  failed?: boolean;
}

const COHORT_WEEKS = 9;
/** Missed work is marked for a week, then closed (founder, 2026-11-16). */
const MISSING_DAYS = 7;

const MATH_NAMES = new Set(SKILLS.Math.flatMap((d) => [d.name, ...d.skills.map((s) => s.name)]));
const RW_NAMES = new Set(
  SKILLS["Reading and Writing"].flatMap((d) => [d.name, ...d.skills.map((s) => s.name)])
);

/** Reading and Writing, Math or Mixed, from the work's words, its link or what it opens. */
export function kindOf(item: Pick<StudentHomeworkItem, "title" | "href" | "opens">): Kind {
  const words = `${item.title} ${item.href ?? ""} ${item.opens?.section ?? ""}`.toLowerCase();
  const math =
    /\bma-skill|math|section=math/.test(words) ||
    [...MATH_NAMES].some((n) => words.includes(n.toLowerCase()));
  const rw =
    /\brw-skill|reading|writing|section=reading/.test(words) ||
    [...RW_NAMES].some((n) => words.includes(n.toLowerCase()));
  return math === rw ? "mixed" : math ? "math" : "rw";
}

/** `zone`: the student's own (student/own-day.ts), for the day a piece was done; Central without one. */
export function workOf(
  item: StudentHomeworkItem,
  todayKey: string,
  zone?: string
): RealWork | null {
  // The day it belongs to: its due time, else its due date, else the day it was done, else (open
  // work with no date at all, like a cohort post) today. A due day is the teacher's, so Central.
  const due = item.dueAt
    ? dayKey(item.dueAt)
    : (item.dueOn ??
      (item.completedAt ? dayKey(item.completedAt, zone) : null) ??
      (item.state !== "done" ? todayKey : null));
  if (!due) return null;
  const from = between(todayKey, due);
  const className = item.source === "school" ? item.from : null;
  const sort: Sort = item.source === "trial" ? "trial" : item.mistakes ? "review" : "skill";
  const state: Work["state"] =
    item.state === "done"
      ? "done"
      : from >= 0
        ? "todo"
        : from >= -MISSING_DAYS
          ? "missing"
          : "closed";
  return {
    id: item.key,
    kind: kindOf(item),
    sort,
    name: item.title,
    much: [
      item.size ? `${item.size.questions} question${item.size.questions === 1 ? "" : "s"}` : null,
      className,
    ]
      .filter(Boolean)
      .join(", "),
    ...(className ? { className } : {}),
    state,
    from,
    ...(state === "done" && item.completedAt
      ? { doneFrom: between(todayKey, dayKey(item.completedAt, zone)) }
      : {}),
    // a mistake set, a Domain quiz and a time trial open over the page, never by a link
    ...(item.classWork
      ? { href: null, classWork: item.classWork }
      : item.mistakes
        ? { href: null, mistakes: { id: item.mistakes } }
        : item.opens
          ? { href: null, opens: item.opens }
          : { href: item.state === "open" ? item.href : (item.result?.reviewHref ?? null) }),
  };
}

/**
 * Open work a teacher or a tutor set, also on Today, with the day it is due in its line ("8 questions, due
 * Friday"). It is set days ahead, so on the day a student looks there is often nothing due: Today said
 * "Nothing due" while work waited. Work due today is there already. A school's missed work leads, then the
 * soonest due. What was done today stays on Today too, whatever its day: done before its due day it was gone after a
 * reload, and "Completed" never counted it (found 2027-01-01).
 */
export function waitingToday(
  items: readonly StudentHomeworkItem[],
  todayKey: string,
  zone?: string
): RealWork[] {
  const done = items.flatMap((i) => {
    const work = i.state === "done" && i.source !== "trial" ? workOf(i, todayKey, zone) : null;
    return work && work.doneFrom === 0 && work.from !== 0 ? { ...work, from: 0, waits: true } : [];
  });
  const open = items
    .filter((i) => i.state === "open" && i.source !== "trial")
    .flatMap((i) => {
      const due = i.dueAt ? dayKey(i.dueAt) : i.dueOn;
      if (!due || due === todayKey || (due < todayKey && i.source !== "school")) return [];
      return { i, due };
    })
    .sort((a, b) => a.due.localeCompare(b.due))
    .flatMap(({ i, due }) => {
      const work = workOf(i, todayKey);
      if (!work || work.state === "closed") return [];
      return {
        ...work,
        from: 0,
        waits: true,
        much: i.size
          ? [pieceLine(i.size.questions, due, todayKey), i.from].filter(Boolean).join(", ")
          : [capital(dueWords(due, todayKey)), i.from].filter(Boolean).join(", "),
      };
    });
  return [...open, ...done];
}

/** A sent review set as Homework shows it: Mixed work, due on the Friday of its week. */
export function reviewWorkOf(
  r: { id: string; dueOn: string; size: number; done: boolean },
  todayKey: string
): RealWork {
  const from = between(todayKey, r.dueOn);
  return {
    id: `review:${r.id}`,
    kind: "mixed",
    sort: "skill",
    name: "Review set",
    much: `${r.size} questions`,
    state: r.done ? "done" : from >= 0 ? "todo" : from >= -MISSING_DAYS ? "missing" : "closed",
    from,
    href: null,
    review: r.id,
  };
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
});

/** Never none: no minutes means a class (homeworkData.ts), and one ended at once would stand as a long one. */
const minutesOf = ({ start, end }: { start: string; end: string }) =>
  Math.max(1, Math.round((Date.parse(end) - Date.parse(start)) / 60_000));

/** An outside tutor's sessions with this student, as Homework shows them (tutor_own_sessions). */
export const sessionsOf = (
  own: readonly { start: string; end: string; join: string | null }[],
  todayKey: string,
  zone?: string
): RealHomework["classes"] =>
  own.map((s) => ({
    from: between(todayKey, dayKey(s.start, zone)),
    time: timeFormat.format(new Date(s.start)),
    at: Date.parse(s.start),
    joinUrl: s.join,
    minutes: minutesOf(s),
    ends: Date.parse(s.end),
  }));

/** What Homework reads for itself. Never rejects: a part that fails is told in `failed`. Started as soon
 *  as the student is known, beside the rest of the page (portal/load.ts). */
export async function homeworkReads(db: SupabaseClient, ctx: StudentContext, nowMs: number) {
  const today = dayKey(nowMs);
  // who teaches them could not be read: there may be homework this knows nothing of
  let failed = Boolean(ctx.taughtUnread);
  const lost = <T>(none: T) => {
    failed = true;
    return none;
  };
  const [homework, cohort, reviews, starts, examDone] = await Promise.all([
    ctx.hasTutor
      ? loadStudentHomework({ userId: ctx.userId, clerkId: ctx.clerkId }, { nowMs }).catch(() =>
          lost(null)
        )
      : null,
    db
      .from("cohort_members")
      .select("cohorts(sat_date)")
      .eq("user_id", ctx.userId)
      .is("left_at", null)
      .limit(1)
      .maybeSingle()
      .then(
        (r) => (r.data as { cohorts: { sat_date: string } | null } | null)?.cohorts ?? null,
        () => null
      ),
    getsReviewSets(ctx.plan.id, ctx.hasTutor)
      ? studentSets(ctx.clerkId, today).catch(() => lost([]))
      : Promise.resolve([]),
    // a class or session today holds the week's exam until the next free day; the exam list asks
    // the same question again where the exam starts, so a failed read here only hides the wait
    hasSessions(ctx.plan.id)
      ? sessionStarts(
          ctx.userId,
          new Date(nowMs - 36 * 3_600_000),
          new Date(nowMs + 15 * 24 * 3_600_000)
        ).catch(() => null)
      : null,
    hasSessions(ctx.plan.id)
      ? // loaded only here: it leads back to this file
        import("@/lib/guarantee/exam-week")
          .then((m) => m.examDoneOf({ id: ctx.userId, clerkId: ctx.clerkId }, ctx.plan.id, nowMs))
          .catch(() => null)
      : null,
  ]);
  if (homework?.failed) failed = true;
  return { items: homework?.items ?? [], cohort, reviews, starts, examDone, failed };
}

/** The Homework page, from its reads and what the rest of the page worked out. */
export function homeworkOf(
  { items, cohort, reviews, starts, examDone, failed }: Awaited<ReturnType<typeof homeworkReads>>,
  calendar: CalendarData | null,
  done: { dailyDone: boolean; challengeDone: boolean },
  studentDays: number,
  nowMs: number,
  /** The student's own, whose midnight turns the page over (student/own-day.ts); Central without one. */
  zone?: string
): RealHomework {
  const today = dayKey(nowMs, zone);
  const held =
    starts && sessionHold(starts, new Date(nowMs), calendar?.timeZone ?? FALLBACK_TIME_ZONE);

  const work = [
    ...items.map((i) => workOf(i, today, zone)),
    ...waitingToday(items, today, zone),
    // the curated review sets the tutor sent, due on the Friday of their week
    ...reviews.map((r) => reviewWorkOf(r, today)),
  ].filter((w): w is RealWork => w !== null);
  const classes = (calendar?.booked ?? [])
    .map((b) => ({
      // a class keeps to Central, as it is run (homeworkData.ts)
      from: between(today, dayKey(b.start, b.kind === "private" ? zone : undefined)),
      time: timeFormat.format(new Date(b.start)),
      at: Date.parse(b.start),
      joinUrl: b.joinUrl ?? null,
      ends: Date.parse(b.end),
      // a Private student's hour is a session, never a class
      ...(b.kind === "private" ? { minutes: minutesOf(b) } : {}),
    }))
    .sort((a, b) => a.at - b.at);
  // a cohort's nine weeks end on its SAT. Zero or less before the first one (the class that starts next week is in
  // week 1, not 2), and past the SAT it counts no more: "Week 9 of 9" stood under "Your Cohort is over"
  const running = cohort && cohort.sat_date >= today ? cohort : null;
  const weekNow = running
    ? COHORT_WEEKS - Math.floor(between(today, running.sat_date) / 7)
    : Math.floor(studentDays / 7) + 1;
  return {
    work,
    classes,
    ...done,
    weekNow,
    weeks: running ? COHORT_WEEKS : null,
    examOpensOn: held?.opensOn ?? null,
    examDone,
    failed,
  };
}

/** Today while a Cohort seat waits to open: the study plan's placement exam is the Cohort's own, so it is due
 *  the day the Cohort's is (exams/placement-due.ts), as the starting score's card says. */
export function withPlacementDue(
  homework: RealHomework,
  entry: Pick<EntryState, "done" | "placementDue"> | null,
  today: string
): RealHomework {
  const { plan } = homework;
  const due = entry && !entry.done ? entry.placementDue : null;
  if (!plan?.examDue || plan.examForm !== PLACEMENT_FORM || !due || due < today) return homework;
  return { ...homework, plan: { ...plan, examDue: due } };
}

/** A workshop, as Today and the Library show it: its sides, and whether it covers a skill the student is
 *  still working on. `zone` is the account's time zone, null when it has none. */
export function workshopOf(
  e: Workshop,
  working: readonly string[],
  zone: string | null
): RealWorkshop {
  const kind = kindOf({ title: e.title, href: null });
  const words = e.title.toLowerCase();
  return {
    id: e.id,
    sections:
      kind === "math"
        ? ["Math"]
        : kind === "rw"
          ? ["Reading and Writing"]
          : ["Reading and Writing", "Math"],
    topic: e.title,
    teacher: e.teacher,
    zone,
    fits: working.some((n) => words.includes(n.toLowerCase())),
    saved: e.saved,
    start: e.start,
    end: e.end,
    // the portal's own way in, and only for a secure meeting (workshopJoin, student/calendar.ts)
    joinUrl: e.joinUrl,
  };
}

export type RealWorkshop = {
  id: string;
  sections: ("Reading and Writing" | "Math")[];
  topic: string;
  teacher: Teacher | null;
  /** The student's time zone; null when the account has none, and the screen asks the device. */
  zone: string | null;
  fits: boolean;
  /** Whether their spot is kept; null when that could not be read. */
  saved: boolean | null;
  start: string;
  end: string;
  /** Opens to join from half an hour before until it ends (joinOpen). */
  joinUrl: string | null;
};
