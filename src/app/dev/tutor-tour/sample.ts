// A made-up tutor's portal, full of students on the way up, for the pictures on the For tutors page
// (scripts/dev/tutor-page-shots.mjs) and for looking at the portal without an account. Every name, score
// and question is invented. Dates are counted from today, so it never goes stale.
import type { SkillFinding } from "@/lib/tutor-portal/findings";
import type { RosterStudent, StudentView, TutorData } from "@/lib/tutor-portal/types";
import { STUDENTS } from "@/app/dashboard/student/_portal/progressData";
import { SKILLS72 } from "@/lib/skills/ids72";
import { MISSED, sampleSittings, WEEK } from "./sample-questions";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** name, predicted, answered this week, hours since last on, homework open, homework late, slipping */
const ROSTER = [
  ["Maya Lindqvist", 1430, WEEK, 1, 1, 0, null],
  ["Theo Castellanos", 1470, 212, 3, 2, 0, null],
  ["Priyanka Rao", 1460, 187, 5, 1, 0, null],
  ["Eli Brandt", 1400, 143, 2, 2, 0, null],
  ["Noor Haddad", 1390, 171, 20, 1, 0, null],
  ["Camille Dufour", 1380, 96, 26, 1, 0, null],
  ["Marcus Bell", 1350, 128, 7, 2, 0, null],
  ["Hana Ito", 1340, 151, 4, 1, 0, null],
  ["Gabriel Nunes", 1310, 88, 30, 1, 0, null],
  ["Wyatt Greer", 1300, 12, 118, 0, 2, "homework"],
] as const;
const DATES = ["2027-03-13", "2027-05-01", "2027-03-13", "2027-06-05"];

export const FIRST = "sample-0";

function roster(now: number): RosterStudent[] {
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
    nextAt: null,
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

export function sampleStudent(now: number): StudentView {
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
      { skill: "Quadratic graphs", why: "Only misses the hard ones", covered: false },
      { skill: "Percentages", why: "Knows it, but slips", covered: false },
      { skill: "Boundaries: sentences", why: "Rushes and misses", covered: false },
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
    last: null,
    next: null,
    notesDue: [],
    code: { parentEmail: "parent@example.com", sends: true, writes: true },
  };
}

export function sampleTutor(now: number): TutorData {
  return {
    kind: "affiliate",
    name: "Priya Shah",
    first: "Priya",
    isAdmin: false,
    readOnly: false,
    students: roster(now),
    sessions: [],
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
