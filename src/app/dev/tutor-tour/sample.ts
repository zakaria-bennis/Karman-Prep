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
  ["Maya Lu", 1430, WEEK, 1, 1, 0, null],
  ["Theo Cole", 1470, 212, 3, 2, 0, null],
  ["Anya Rao", 1460, 187, 5, 1, 0, null],
  ["Eli Brandt", 1400, 143, 2, 2, 0, null],
  ["Noor Haddad", 1390, 171, 20, 1, 0, null],
  ["Camille Ford", 1380, 96, 26, 1, 0, null],
  ["Marcus Bell", 1350, 128, 7, 2, 0, null],
  ["Hana Ito", 1340, 151, 4, 1, 0, null],
  ["Gabriel Nunes", 1310, 88, 30, 1, 0, null],
  ["Wyatt Greer", 1300, 12, 118, 0, 2, "homework"],
] as const;
const DATES = ["2027-03-13", "2027-05-01", "2027-03-13", "2027-06-05"];

export const FIRST = "sample-0";
const ZOOM = "https://us02web.zoom.us/j/84031557291";

/** When the tutor meets them, in hours from the next full hour; Maya's is the next one, or, looking back
 *  on it (`after`), the one that has just ended. */
const MEETS = [1, 3, 25, 27, 49, 52, 73, 76, 97, 99];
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
    ...MEETS.map((h, i) => one(i, h - 168, i < 8)),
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
    slip,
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
    first: "Maya",
    track: "code",
    cohortId: null,
    testDate: DATES[0],
    student: {
      label: "Maya",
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
      slow: { count: 6, of: 98, domains: [{ name: "Advanced Math", slow: 4, total: 13 }] },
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
        finding("Inferences: research findings", "Nearly there", "A few more together", 3, 8),
        finding(
          "Systems of linear equations",
          "Gets it right, too slowly",
          "Do a few with a timer",
          2,
          9
        ),
      ],
      habits: [
        {
          id: "changes-hurt",
          title: "Changing answers",
          says: "Maya changed 11 answers this month. Eight of them were right before.",
          todo: "Ask why before each change.",
          pairs: [
            { name: "Right before", value: 8 / 11, say: "8" },
            { name: "Right after", value: 3 / 11, say: "3" },
          ],
        },
      ],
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
        title: "Radians",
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
      {
        id: "h3",
        title: "Transitions: contrast",
        dueOn: day(-3),
        state: "done",
        doneAt: new Date(now - 4 * DAY).toISOString(),
        mine: true,
      },
    ],
    notes: [],
    last: { id: last.id, at: last.start },
    next: { id: next.id, at: next.start, joinUrl: ZOOM, minutes: 60 },
    notesDue: [],
    code: {
      // five letters: shorter than Gmail lets anyone sign up with, so it is nobody's
      parentEmail: "wenlu@gmail.com",
      sends: true,
      zoom: false,
      held: [{ id: last.id, start: last.start, minutes: 60, written: null, sent: !after }],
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
