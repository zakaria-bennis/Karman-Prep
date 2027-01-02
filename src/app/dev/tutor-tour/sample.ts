// A made-up tutor's portal, full of students on the way up, for the pictures on the For tutors page
// (scripts/dev/tutor-page-shots.mjs) and for looking at the portal without an account. Every name, score
// and question is invented. Dates are counted from today, so it never goes stale.
import type { SkillFinding } from "@/lib/tutor-portal/findings";
import type { RosterStudent, StudentView, TutorData, TutorSession } from "@/lib/tutor-portal/types";
import { STUDENTS } from "@/app/dashboard/student/_portal/progressData";
import { SKILLS72 } from "@/lib/skills/ids72";
import { MISSED, sampleExam, sampleSittings, WEEK } from "./sample-questions";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** name, predicted, answered this week, hours since last on, homework open, homework late, slipping */
const ROSTER = [
  ["Wyatt Lu", 1430, WEEK, 1, 1, 0, null],
  ["Theo Cole", 1470, 212, 3, 2, 0, null],
  ["Anya Rao", 1460, 187, 5, 1, 0, null],
  ["Eli Brandt", 1400, 143, 2, 2, 0, null],
  ["Noor Haddad", 1390, 171, 20, 1, 0, null],
  ["Camille Ford", 1380, 96, 26, 1, 0, null],
  ["Owen Greer", 1300, 12, 118, 0, 2, "homework"],
] as const;
const DATES = ["2027-03-13", "2027-05-01", "2027-03-13", "2027-06-05"];

export const FIRST = "sample-0";
const ZOOM = "https://us02web.zoom.us/j/84031557291";

/** When the tutor meets them, in hours from the next full hour; Wyatt's is the next one, or, looking back
 *  on it (`after`), the one that has just ended. */
const MEETS = [1, 3, 25, 27, 49, 52, 73];
const hour = (now: number) => Math.ceil(now / HOUR) * HOUR;

function sessions(now: number, after: boolean): TutorSession[] {
  const from = hour(now);
  const one = (i: number, at: number, sent = false): TutorSession => ({
    id: `session-${i}-${at}`,
    kind: "own",
    start: new Date(from + at * HOUR).toISOString(),
    end: new Date(from + (at + 1) * HOUR).toISOString(),
    minutes: 60,
    who: ROSTER[i][0],
    studentId: `sample-${i}`,
    cohortId: null,
    joinUrl: ZOOM,
    status: "scheduled",
    noteSent: sent,
    marked: false,
  });
  return [
    // last week's: all sent but the two just held
    ...MEETS.map((h, i) => one(i, h - 168, i < MEETS.length - 2)),
    ...MEETS.map((h, i) => (after && i === 0 ? one(0, -2) : one(i, h))),
    ...MEETS.map((h, i) => one(i, h + (after && i === 0 ? 165 : 168))),
  ].sort((a, b) => a.start.localeCompare(b.start));
}

function roster(now: number, meets: readonly TutorSession[]): RosterStudent[] {
  return ROSTER.map(([name, predicted, week, ago, open, late, slip], i) => ({
    id: `sample-${i}`,
    clerkId: `sample-${i}`,
    name,
    first: name.split(" ")[0],
    track: "code",
    cohortId: null,
    predicted,
    week,
    lastActive: new Date(now - ago * HOUR).toISOString(),
    flags: 0,
    homeworkOpen: open,
    homeworkLate: late,
    homework: open || late ? "has" : "none",
    slip,
    slipFrom: null,
    away: null,
    nextAt:
      meets.find((s) => s.studentId === `sample-${i}` && Date.parse(s.end) > now)?.start ?? null,
    testDate: DATES[i % DATES.length],
  }));
}

const finding = (
  name: string,
  says: string,
  todo: string,
  missed: number,
  of: number
): SkillFinding => {
  const skill = SKILLS72.find((k) => k.name === name)!;
  return {
    id: skill.id,
    name,
    section: skill.section,
    level: 2,
    reading: "shaky",
    says,
    todo,
    missed,
    of,
  };
};

/** `after`: the session has just ended, and three skills were taught. */
export function sampleStudent(now: number, after: boolean): StudentView {
  const mine = sessions(now, after).filter((s) => s.studentId === FIRST);
  const next = mine.find((s) => Date.parse(s.end) > now)!;
  const last = mine.filter((s) => Date.parse(s.end) <= now).at(-1)!;
  const day = (n: number) => new Date(now + n * DAY).toISOString().slice(0, 10);
  const { days } = STUDENTS.rising;
  const levels = Object.fromEntries(
    SKILLS72.map((k, i) => [
      k.name,
      { level: [3, 2, 3, 3, 2, 3, 2, 3, 1, 3][i % 10], questions: 18 + ((i * 7) % 23) },
    ])
  );
  for (const m of MISSED) levels[m.skill] = { level: 2, questions: 24 };
  return {
    id: FIRST,
    clerkId: FIRST,
    name: ROSTER[0][0],
    first: "Wyatt",
    track: "code",
    cohortId: null,
    testDate: DATES[0],
    student: {
      label: "Wyatt",
      days,
      exams: STUDENTS.rising.exams,
      now: STUDENTS.rising.now,
      testIn: Math.round((Date.parse(DATES[0]) - now) / DAY),
      sittings: sampleSittings(days),
    },
    skills: levels,
    examMisses: sampleExam(days),
    exam: {
      at: new Date(now - 3 * DAY).toISOString(),
      total: 1430,
      change: 50,
      reading: { score: 690, change: 10 },
      math: { score: 740, change: 40 },
      costly: [
        { name: "Quadratic graphs", points: 30, missed: 3, total: 4 },
        { name: "Percentages", points: 20, missed: 2, total: 3 },
        { name: "Boundaries: sentences", points: 20, missed: 2, total: 4 },
      ],
    },
    findings: {
      teach: [
        finding(
          "Quadratic graphs",
          "Only misses the hard ones",
          "Go straight to hard questions",
          4,
          9
        ),
        finding("Percentages", "Knows it, but slips", "Check one step together", 3, 9),
        finding("Boundaries: sentences", "Rushes and misses", "Read each one out loud", 3, 10),
        finding("Inferences: conclusions", "Nearly there", "A few more together", 3, 8),
        finding(
          "Systems of linear equations",
          "Gets it right, too slowly",
          "Do a few with a timer",
          2,
          9
        ),
      ],
      habit: "changes-hurt",
      answers: 640,
    },
    flagged: [],
    myNote: "Likes to see the graph first. Ask for the reason before showing the answer.",
    sat: { offered: ["2027-03-13", "2027-05-01", "2027-06-05"], chosen: [DATES[0]] },
    plan: [
      { skill: "Quadratic graphs", why: "Only misses the hard ones", covered: after },
      { skill: "Percentages", why: "Knows it, but slips", covered: after },
      { skill: "Boundaries: sentences", why: "Rushes and misses", covered: after },
    ],
    weeks: [95, 120, 150, 135, 180, 205, 190, 245],
    brief: {
      answered: WEEK,
      right: 131,
      days: 6,
      queue: sampleSittings(days).flatMap((x) =>
        x.asked.filter((a) => a.id.startsWith("m-")).map((a) => a.id)
      ),
      focus: [],
    },
    promised: null,
    homework: [
      {
        id: "h1",
        title: "Absolute value",
        dueOn: day(2),
        state: "open",
        doneAt: null,
        mine: true,
      },
      {
        id: "h2",
        title: "Verb tense",
        dueOn: day(-1),
        state: "done",
        doneAt: new Date(now - 20 * HOUR).toISOString(),
        mine: true,
      },
    ],
    notes: [],
    last: { id: last.id, at: last.start },
    next: { id: next.id, at: next.start, joinUrl: ZOOM, minutes: 60 },
    notesDue: [],
    code: {
      next: { id: next.id, start: next.start, end: next.end },
      zone: null,
      // .test is kept for tests, so it can be nobody's
      parentEmail: "parents@lu.test",
      sends: true,
      zoom: false,
      gap: null,
      held: [
        {
          id: last.id,
          start: last.start,
          minutes: 60,
          written: null,
          draft: null,
          went: after ? null : { at: last.start, text: null, how: "karman" },
        },
      ],
    },
  };
}

export function sampleTutor(now: number, after: boolean): TutorData {
  const meets = sessions(now, after);
  return {
    kind: "affiliate",
    name: "Priya Shah",
    first: "Priya",
    isAdmin: false,
    readOnly: false,
    students: roster(now, meets),
    sessions: meets,
    classes: [],
    flags: [],
    unread: [],
    setup: null,
    pay: null,
    seats: {
      code: "K7MX-4QPD",
      used: ROSTER.length,
      limit: 40,
      active: true,
      status: "active",
      renews: null,
    },
    tour: "done",
    now: new Date(now).toISOString(),
  };
}
