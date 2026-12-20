// Made-up children for /dev/parent: every name and number here is invented. Each is one of the cases
// the practice line must draw right (founder, 2026-12-17): a usual student, a quiet week, one huge
// day, a brand-new student, one who has never practiced, and two children for one parent.
import type { DayLog, Student } from "@/app/dashboard/student/_portal/progressData";
import type { ChildView, ParentView } from "@/lib/parent/view";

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
  return { label: "Sample", days, exams, now: exams.at(-1)?.score ?? 0, testIn: 61, log };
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
} as const;
export type SampleCase = keyof typeof CASES;
export const SAMPLE_CASES = Object.keys(CASES) as SampleCase[];

function childOf(key: SampleCase): ChildView {
  const c = CASES[key];
  return {
    id: key,
    firstName: c.first,
    name: `${c.first} Sample`,
    planId: "pro",
    planName: "Pro",
    guaranteed: false,
    private: false,
    testDate: null,
    student: c.student(),
    streak: 0,
    today: { dailyDone: false, challengeDone: false },
    skills: [
      { section: "Reading and Writing", levels: [10, 12, 9, 5] },
      { section: "Math", levels: [14, 10, 8, 4] },
    ],
    reinforce: [],
    homework: null,
    upcoming: [],
    past: [],
    hours: null,
    notes: [],
    tutor: null,
    chat: [],
    thread: [],
    guarantee: null,
    pro: null,
    start: null,
    startWhy: null,
    promise: null,
    billing: { status: null, canManage: false, payments: [] },
    parents: [],
    daily: true,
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
    settings: {
      dailyTime: null,
      zone: "America/Chicago",
      alerts: { lateHomework: false, missedSession: false },
    },
    invites: [],
    waiting: [],
    day: null,
  };
}
