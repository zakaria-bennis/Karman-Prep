// Wyatt, the made-up student whose parent portal is pictured on the SAT program page (founder, 2026-12-27).
// Every number here is invented. He joined the cohort of March 1 from a start of 1210, and the page shows
// three evenings of the same nine weeks: `day` picks one, and everything is worked out as of that day, by
// the portal's own rules (promise.ts, guarantee.ts). scripts/dev/sales-page-shots.mjs takes the pictures.
import type { DayLog, Student } from "@/app/dashboard/student/_portal/progressData";
import { addDayKey } from "@/lib/dates/calendar-days";
import { guaranteeFor } from "@/lib/parent/guarantee";
import { CLIMB } from "@/lib/marketing/climb";
import { promiseStatus } from "@/lib/parent/promise";
import type { DayTask } from "@/lib/parent/today";
import type { ChildView, ParentView, SessionView } from "@/lib/parent/view";

const JOINED = "2027-02-21";
const SAT = "2027-05-01";
const START = CLIMB.start;
/** The starting test and the weekly ones: the page's own climb, score for score (lib/marketing/climb.ts), its last the
 *  week of the SAT. */
const TESTS: [string, number, number][] = [
  // day, Reading and Writing, Math
  ["2027-02-27", 620, 590],
  ["2027-03-06", 620, 620],
  ["2027-03-13", 640, 640],
  ["2027-03-20", 640, 630],
  ["2027-03-27", 660, 670],
  ["2027-04-03", 690, 710],
  ["2027-04-10", 680, 710],
  ["2027-04-17", 710, 730],
  ["2027-04-23", 730, 760],
  ["2027-04-26", 750, 780],
];
/** The live classes: Tuesday and Thursday evenings, 6 to 7 in the central time zone. */
const CLASSES = Array.from({ length: 18 }, (_, i) =>
  addDayKey("2027-03-02", Math.floor(i / 2) * 7 + (i % 2) * 2)
);
const HOUR = 3_600_000;
/** 6 pm Central on that day (the clocks change on March 14). */
const at6 = (day: string) =>
  new Date(Date.parse(`${day}T18:00:00.000Z`) + (day < "2027-03-14" ? 6 : 5) * HOUR).toISOString();
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / (24 * HOUR));

const EVENINGS: Record<
  string,
  {
    platinum: number;
    note: string;
    working: [string, string][];
    raised: [string, number][];
    levels: [number[], number[]];
  }
> = {
  "2027-03-10": {
    platinum: 6,
    note: "Wyatt got every slope question right today. Next we work on commas.",
    working: [
      ["Commas and clauses", "Where one idea ends and the next begins"],
      ["Linear functions", "How a line changes, from its equation"],
    ],
    raised: [
      ["Slope and rate of change", 1],
      ["Verb tense", 3],
    ],
    levels: [
      [15, 8, 5, 3, 3],
      [22, 10, 6, 4, 3],
    ],
  },
  "2027-04-07": {
    platinum: 27,
    note: "He explained a quadratic to the whole class tonight. Math is moving fast.",
    working: [
      ["Circle equations", "The center and the radius, from the equation"],
      ["Transitions", "The word that joins two ideas"],
    ],
    raised: [
      ["Solving quadratic equations", 1],
      ["Commas and clauses", 2],
      ["Percentages", 4],
    ],
    levels: [
      [7, 5, 4, 7, 11],
      [10, 6, 6, 7, 16],
    ],
  },
  "2027-04-28": {
    platinum: 51,
    note: "Wyatt is ready for Saturday. A light review and a good night's sleep.",
    working: [
      ["Inferences", "What must be true, from what the text says"],
      ["Circle equations", "The center and the radius, from the equation"],
    ],
    raised: [
      ["Transitions", 1],
      ["Circle theorems", 2],
      ["Systems of linear equations", 5],
    ],
    levels: [
      [3, 2, 3, 4, 22],
      [3, 3, 4, 6, 29],
    ],
  },
};
export const EVENING_DAYS = Object.keys(EVENINGS);

/** Half past seven that evening, when a parent looks. */
export const eveningOf = (day: string) => Date.parse(at6(day)) + 1.5 * HOUR;

const noise = (day: number, k: number) => {
  const v = Math.sin(day * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function logTo(days: number): DayLog[] {
  return Array.from({ length: days + 1 }, (_, day) => {
    const rest = noise(day, 9) < 0.11 && day < days - 6;
    const minutes = rest ? 0 : Math.round(24 + noise(day, 3) * 28 + (day / 66) * 22);
    const questions = Math.round(minutes * 0.9);
    return {
      day,
      questions,
      correct: Math.round(questions * (0.62 + (day / 66) * 0.2 + noise(day, 2) * 0.08)),
      minutes,
      byNow: Math.round(minutes * 0.6),
      daily10: minutes > 0,
      exam: 0,
      pace: minutes ? 70 : 0,
      sets: minutes > 25 ? Math.floor(minutes / 25) : 0,
      fives: 0,
      challenge: minutes > 0 && noise(day, 6) > 0.4,
    };
  });
}

const task = (
  id: string,
  name: string,
  much: string,
  sort: DayTask["sort"],
  kind: DayTask["kind"],
  done: boolean
): DayTask => ({
  id,
  name,
  much,
  kind,
  sort,
  state: done ? "done" : "todo",
});

export function wyattView(asked: string | undefined): ParentView {
  const today = asked && EVENINGS[asked] ? asked : EVENING_DAYS[EVENING_DAYS.length - 1];
  const e = EVENINGS[today];
  const now = eveningOf(today);
  const days = daysBetween(JOINED, today);
  const taken = TESTS.filter(([d]) => d <= today);
  const score = taken[taken.length - 1][1] + taken[taken.length - 1][2];
  const student: Student = {
    label: "Wyatt",
    days,
    today,
    exams: taken.map(([d, rw, math], i) => ({
      day: daysBetween(JOINED, d),
      score: rw + math,
      rw,
      math,
      form: i || 99,
    })),
    now: score,
    testIn: daysBetween(today, SAT),
    log: logTo(days),
  };
  const classOf = (day: string, i: number): SessionView => ({
    id: `class-${i}`,
    kind: "Class",
    startsAt: at6(day),
    endsAt: new Date(Date.parse(at6(day)) + HOUR).toISOString(),
    with: "Elena",
    status: day < today ? "completed" : "scheduled",
    joinUrl: null,
  });
  const held = CLASSES.map(classOf).filter((c) => Date.parse(c.endsAt) < now);
  const next = CLASSES.map(classOf).filter((c) => Date.parse(c.endsAt) >= now);
  const tasks = [
    task("daily", "Daily 10", "10 questions", "daily", "mixed", true),
    task("lesson", e.working[0][0], "Lesson", "lesson", "math", true),
    task("set", e.working[0][0], "8 questions", "skill", "math", true),
    task("cards", "Transitions", "20 flashcards", "cards", "rw", false),
  ];
  const child: ChildView = {
    id: "wyatt",
    firstName: "Wyatt",
    name: "Wyatt",
    planId: "cohort",
    planName: "Cohort",
    guaranteed: true,
    private: false,
    testDate: SAT,
    student,
    day: {
      tasks,
      done: 3,
      of: 4,
      minutesLeft: 10,
      rest: false,
      week: { done: 11, given: 14, late: 0 },
      failed: false,
    },
    skills: [
      { section: "Reading and Writing", levels: e.levels[0], begun: 2 },
      { section: "Math", levels: e.levels[1], begun: 2 },
    ],
    raised: e.raised.map(([name, ago]) => ({ name, day: addDayKey(today, -ago) })),
    proficient: Array.from({ length: days + 1 }, (_, i) =>
      Math.round(e.platinum * (i / days) ** 1.25)
    ),
    working: e.working.map(([name, means]) => ({ name, means })),
    exam: null,
    upcoming: next,
    past: held.reverse(),
    hours: null,
    booking: null,
    notes: [
      {
        id: "note",
        from: "Elena",
        at: new Date(Date.parse(at6(addDayKey(today, -1))) + HOUR).toISOString(),
        body: e.note,
      },
    ],
    tutor: "Elena",
    chat: [],
    writesTo: null,
    letters: [],
    thread: [],
    guarantee: guaranteeFor("cohort", START, score),
    pro: null,
    start: "in",
    startWhy: null,
    promisePlan: "cohort",
    claim: null,
    promise: promiseStatus({
      plan: "cohort",
      now,
      held,
      firstAt: at6(CLASSES[0]),
      exams: taken.slice(1).map(([d]) => ({ at: `${d}T18:00:00.000Z` })),
      due: Array.from({ length: 25 }, (_, i) => ({ done: i !== 11 })),
      baseline: "in",
    }),
    billing: { status: null, renewing: false, canManage: false, payments: [] },
    pay: null,
    parents: [],
    daily: true,
    failed: [],
  };
  return {
    parent: { firstName: null, email: null, isAdmin: false },
    children: [{ id: "wyatt", firstName: "Wyatt", name: "Wyatt", hours: "closed" }],
    child,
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
    day: null,
    failed: [],
  };
}
