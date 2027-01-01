// Made-up children for /dev/parent: every name and number here is invented. The first five are the cases
// the practice line must draw right (founder, 2026-12-17): a usual student, a quiet week, one huge
// day, a brand-new student, one who has never practiced. Then one on each taught plan, one whose page
// did not load, and two children for one parent.
import type { DayLog, Student } from "@/app/dashboard/student/_portal/progressData";
import { addDayKey } from "@/lib/dates/calendar-days";
import { centralDay, endOfCentralDay } from "@/lib/dates/test-day";
import type { DayTask, DayView } from "@/lib/parent/today";
import type { ChildPart, ChildView, ParentView, SessionView } from "@/lib/parent/view";

/** The same "random" number every time for the same day and purpose. */
const noise = (day: number, k: number) => {
  const v = Math.sin(day * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A log of `n` days ending today, its minutes from `minutes(day)`. Questions, right answers and
 *  what the day was made of follow the minutes. Today is part done: `byNow` is about half. */
function logOf(n: number, minutes: (day: number) => number): DayLog[] {
  return Array.from({ length: n }, (_, day) => {
    const m = Math.max(0, Math.round(minutes(day)));
    const questions = m ? Math.max(1, Math.round(m * (0.8 + noise(day, 1) * 0.5))) : 0;
    return {
      day,
      questions,
      correct: Math.round(questions * (0.62 + noise(day, 2) * 0.28)),
      minutes: m,
      byNow: Math.round(m * (0.35 + noise(day, 3) * 0.4)),
      daily10: m > 0 && noise(day, 4) > 0.15,
      exam: 0,
      pace: m ? 70 : 0,
      sets: m > 25 ? Math.floor(m / 25) : 0,
      fives: m > 50 && noise(day, 5) > 0.5 ? 1 : 0,
      challenge: m > 0 && noise(day, 6) > 0.5,
    };
  });
}

/** A usual student: most days 25 to 70 minutes, a rest day now and then, rising lately. */
const usual = (n: number, seed: number) => (day: number) =>
  noise(day, seed) < 0.16 ? 0 : 14 + noise(day, seed + 1) * 36 + (day / n) * 12;

function studentOf(log: DayLog[], exams: Student["exams"] = []): Student {
  const days = log.length - 1;
  // today is the last day, and its minutes are only those so far
  const last = log[days];
  log[days] = { ...last, minutes: last.byNow ?? last.minutes };
  return {
    label: "Sample",
    days,
    today: centralDay(),
    exams,
    now: exams.at(-1)?.score ?? 0,
    testIn: 61,
    log,
  };
}

const CASES = {
  usual: {
    first: "Maya",
    student: () =>
      studentOf(
        // the last week a little stronger than the one before, with one rest day in it
        logOf(140, (d) => (d >= 133 ? [55, 0, 62, 71, 58, 80, 50][d - 133] : usual(140, 7)(d))),
        [
          { day: 40, score: 1180 },
          { day: 110, score: 1260 },
        ]
      ),
  },
  // an exam today that got right what an earlier one had missed
  exam: {
    first: "Maya",
    student: () =>
      studentOf(logOf(140, usual(140, 7)), [
        { day: 110, score: 1260 },
        { day: 139, score: 1310, mended: { name: "Circle equations", total: 3 } },
      ]),
  },
  quiet: {
    first: "Leo",
    student: () =>
      studentOf(logOf(60, (d) => (d >= 50 && d < 59 ? 0 : d === 59 ? 0 : usual(60, 11)(d)))),
  },
  huge: {
    first: "Ava",
    student: () => studentOf(logOf(40, (d) => (d === 36 ? 236 : usual(40, 17)(d)))),
  },
  new: { first: "Noah", student: () => studentOf(logOf(3, (d) => [0, 18, 42][d])) },
  never: { first: "Ella", student: () => studentOf(logOf(1, () => 0)) },
  cohort: { first: "Ruby", student: () => studentOf(logOf(30, usual(30, 23))) },
  private: { first: "Wyatt", student: () => studentOf(logOf(50, usual(50, 29))) },
  failed: { first: "Ivy", student: () => studentOf(logOf(20, usual(20, 31))) },
} as const;
export type SampleCase = keyof typeof CASES;
export const SAMPLE_CASES = Object.keys(CASES) as SampleCase[];

const MS_HOUR = 3_600_000;
/** 5 PM Central on the day `days` from today: a class starts on the hour or the half hour. */
const at = (days: number) =>
  new Date(
    endOfCentralDay(addDayKey(centralDay(), days - 1)).getTime() + 17 * MS_HOUR
  ).toISOString();

const task = (
  id: string,
  name: string,
  much: string,
  state: DayTask["state"],
  sort: DayTask["sort"] = "skill",
  kind: DayTask["kind"] = "math"
): DayTask => ({ id, name, much, kind, sort, state });

/** A day of a study plan with the first `done` pieces finished. */
function dayOf(done: number): DayView {
  const tasks = [
    task("daily", "Daily 10", "10 questions", "todo", "daily", "mixed"),
    task("lesson", "Circles and radians", "Lesson", "todo", "lesson"),
    task("set", "Circles and radians", "8 questions", "todo"),
    task("cards", "Transitions", "20 flashcards", "todo", "cards", "rw"),
    task("challenge", "Challenge", "2 questions", "todo", "challenge", "mixed"),
  ].map((t, i) => (i < done ? { ...t, state: "done" as const } : t));
  return {
    tasks,
    done,
    of: tasks.length,
    minutesLeft: done === tasks.length ? 0 : (tasks.length - done) * 10,
    rest: false,
    week: { done: 4 + done, given: 12, late: 0 },
    failed: false,
  };
}

const session = (id: string, kind: SessionView["kind"], start: string): SessionView => ({
  id,
  kind,
  startsAt: start,
  endsAt: new Date(Date.parse(start) + MS_HOUR).toISOString(),
  with: "Elena",
  status: "scheduled",
  joinUrl: null,
});

/** What each taught plan adds. */
const TAUGHT: Partial<Record<SampleCase, Partial<ChildView>>> = {
  cohort: {
    planId: "cohort",
    planName: "Cohort",
    guaranteed: true,
    tutor: "Elena",
    exam: null,
    upcoming: [session("c1", "Class", at(1)), session("c2", "Class", at(8))],
    past: [session("c0", "Class", at(-6))],
    notes: [
      {
        id: "n1",
        from: "Elena",
        at: at(-6),
        body: "Ruby asked great questions about slope today.",
      },
    ],
  },
  private: {
    planId: "private-20",
    planName: "Private 20",
    guaranteed: true,
    private: true,
    tutor: "Elena",
    exam: null,
    hours: { total: 20, used: 7, booked: 2, left: 11 },
    booking: {
      account: {
        pack: "private-20",
        bought: 20,
        bonusMinutes: 0,
        latePass: true,
        moves: [],
        sessions: [
          { id: "s0", start: Date.parse(at(-3)), minutes: 60, focus: [], state: "done" },
          { id: "s1", start: Date.parse(at(1)), minutes: 60, focus: [], state: "booked" },
          { id: "s2", start: Date.parse(at(4)), minutes: 60, focus: [], state: "booked" },
        ],
      },
      tutor: { name: "Elena", clerkId: "sample-tutor", eventTypeId: 1 },
      satDay: null,
    },
    upcoming: [session("s1", "1:1", at(1)), session("s2", "1:1", at(4))],
    past: [session("s0", "1:1", at(-3))],
    notes: [
      {
        id: "n4",
        from: "Elena",
        at: at(-3),
        body: "Wyatt can now read a quadratic graph and explain each step out loud. Percentages are next.",
      },
      {
        id: "n3",
        from: "Elena",
        at: at(-7),
        body: "We slowed down on sentence boundaries. Reading each one out loud helps Wyatt a lot, so we'll keep doing it.",
      },
      {
        id: "n2",
        from: "Elena",
        at: at(-10),
        body: "Wyatt had a school test this week, so we moved Thursday's session to Saturday and kept the homework light.",
      },
    ],
  },
  failed: {
    failed: ["progress", "day", "raised", "sessions", "notes", "chat", "messages", "billing"],
    tutor: "Elena",
    private: true,
  },
};

function childOf(key: SampleCase): ChildView {
  const c = CASES[key];
  const student = c.student();
  const today = student.today ?? centralDay();
  const never = key === "never";
  const taught = TAUGHT[key];
  const day = dayOf(key === "usual" ? 3 : key === "new" ? 5 : 0);
  const base: ChildView = {
    id: key,
    firstName: c.first,
    name: `${c.first} Sample`,
    planId: "pro",
    planName: "Pro",
    guaranteed: false,
    private: false,
    testDate: addDayKey(today, 61),
    student,
    day: { ...day, failed: !!taught?.failed?.includes("day" satisfies ChildPart) },
    skills: never
      ? [
          { section: "Reading and Writing", levels: [36, 0, 0, 0, 0], begun: 0 },
          { section: "Math", levels: [36, 0, 0, 0, 0], begun: 0 },
        ]
      : [
          { section: "Reading and Writing", levels: [10, 12, 5, 4, 5], begun: 4 },
          { section: "Math", levels: [14, 10, 5, 3, 4], begun: 6 },
        ],
    raised: never
      ? []
      : [
          { name: "Transitions", day: addDayKey(today, -2) },
          { name: "Linear equations", day: addDayKey(today, -11) },
        ],
    proficient:
      student.log?.map((_, i, all) => (never ? 0 : Math.round((i / all.length) * 9))) ?? [],
    working: [
      { name: "Circles and radians", means: "Angles, arcs and lengths in a circle" },
      { name: "Transitions", means: "The word that joins two ideas" },
    ],
    exam: { due: addDayKey(today, 3), name: "Full-length exam 2" },
    upcoming: [],
    past: [],
    hours: null,
    booking: null,
    notes: [],
    tutor: null,
    chat: [],
    writesTo: null,
    letters: [],
    thread: [],
    guarantee: null,
    pro: null,
    start: null,
    startWhy: null,
    promise: null,
    promisePlan: null,
    claim: null,
    billing: { status: null, renewing: false, canManage: false, payments: [] },
    pay: null,
    parents: [],
    daily: true,
    failed: [],
  };
  return { ...base, ...taught };
}

/** The day page of a child who did an exam and a little practice today. */
function examDay(): NonNullable<ParentView["day"]> {
  const today = centralDay();
  return {
    report: {
      day: today,
      timeZone: "America/Chicago",
      isToday: true,
      minutes: 146,
      answered: 116,
      correct: 91,
      accuracy: 78,
      skills: [
        { label: "Circle equations", answered: 3, correct: 3 },
        { label: "Linear functions", answered: 9, correct: 7 },
        { label: "Transitions", answered: 8, correct: 7 },
        { label: "Main idea", answered: 6, correct: 4 },
      ],
      early: [],
      tutorNote: null,
    },
    work: dayOf(3),
    today,
  };
}

/** The page's data for one case; "two" is the usual student and the quiet one, under one parent. */
export function sampleView(asked: string | undefined, child: string | undefined): ParentView {
  const two = asked === "two";
  const open = (two ? (child === "quiet" ? "quiet" : "usual") : asked) as SampleCase;
  const key = SAMPLE_CASES.includes(open) ? open : "usual";
  const kids = two ? (["usual", "quiet"] as SampleCase[]) : [key];
  return {
    parent: { firstName: "Sample", email: null, isAdmin: false },
    children: kids.map((k) => ({
      id: k,
      firstName: CASES[k].first,
      name: `${CASES[k].first} Sample`,
      hours: "closed",
    })),
    child: childOf(key),
    seats: [],
    timeZone: "America/Chicago",
    settings: {
      dailyTime: null,
      alerts: { lateHomework: false, missedSession: false },
      mailsOff: [],
    },
    invites: [],
    waiting: [],
    refused: [],
    day: key === "exam" ? examDay() : null,
    failed: [],
  };
}
