// A tutor in the middle of a full week, for the film of the portal on the For tutors page (scripts/dev/tutor-film.mjs):
// sixteen students, five sessions today, two statuses to send and homework at every stage. Every name and score is
// invented, and the day is counted from `now`.
import type { RosterStudent, TutorData, TutorSession } from "@/lib/tutor-portal/types";
import { sampleTutor } from "./sample";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The tutor's desk is in California, in winter. */
const DESK = 8 * HOUR;

/** name, predicted, answered this week, hours since last on, homework open, homework late, slipping */
const ROSTER = [
  ["Wyatt Lu", 1430, 162, 1, 1, 0, null],
  ["Maya Castellanos", 1480, 226, 2, 2, 0, null],
  ["Theo Cole", 1470, 212, 3, 1, 0, null],
  ["Anya Rao", 1460, 187, 5, 0, 0, null],
  ["Eli Brandt", 1400, 143, 2, 2, 0, null],
  ["Noor Haddad", 1390, 171, 20, 1, 0, null],
  ["Camille Ford", 1380, 96, 16, 1, 0, null],
  ["Jonah Pike", 1350, 118, 9, 0, 0, null],
  ["Lena Fischer", 1510, 240, 1, 1, 0, null],
  ["Tariq Osman", 1420, 164, 12, 3, 0, null],
  ["Ruby Tran", 1290, 88, 14, 1, 1, null],
  ["Felix Moreau", 1360, 133, 7, 0, 0, null],
  ["Amara Bell", 1440, 205, 4, 2, 0, null],
  ["Henry Vance", 1330, 74, 22, 1, 0, null],
  ["Chloe Danvers", 1500, 198, 3, 1, 0, null],
  ["Owen Greer", 1300, 12, 118, 0, 2, "homework"],
] as const;
const DATES = ["2027-03-13", "2027-05-01", "2027-03-13", "2027-06-05"];

/** Who, on which day from today, at what hour, and whether the parents have their status. */
const MEETS: readonly [who: number, day: number, at: number, sent?: true][] = [
  [8, -8, 16, true],
  [12, -7, 15.5, true],
  [14, -7, 17, true],
  [4, -6, 16, true],
  [5, -5, 16.5, true],
  [2, -5, 18, true],
  [13, -4, 16, true],
  [9, -3, 10, true],
  [11, -3, 11.5, true],
  [7, -2, 13, true],
  [6, -1, 15.5, true],
  [9, -1, 16.5],
  [10, -1, 18],
  [0, 0, 15.5],
  [3, 0, 16.5],
  [1, 0, 17.5],
  [2, 0, 18.5],
  [8, 0, 19.5],
  [4, 1, 16],
  [12, 1, 17],
  [14, 1, 18.5],
  [5, 2, 16],
  [13, 2, 17.5],
  [7, 3, 15.5],
  [11, 3, 17],
  [15, 4, 10],
  [6, 4, 11.5],
  [9, 5, 13],
  [10, 6, 16],
];

function sessions(now: number): TutorSession[] {
  const today = Math.floor((now - DESK) / DAY) * DAY + DESK;
  return MEETS.map(([who, day, at, sent], i) => {
    const start = today + day * DAY + at * HOUR;
    return {
      id: `busy-${i}`,
      kind: "own",
      start: new Date(start).toISOString(),
      end: new Date(start + HOUR).toISOString(),
      minutes: 60,
      who: ROSTER[who][0],
      studentId: `sample-${who}`,
      cohortId: null,
      joinUrl: "https://us02web.zoom.us/j/84031557291",
      status: "scheduled",
      noteSent: !!sent,
      marked: false,
    };
  });
}

export function busyTutor(now: number): TutorData {
  const meets = sessions(now);
  const ago = (hours: number) => new Date(now - hours * HOUR).toISOString();
  const flags = [
    { id: "f1", questionId: "m-1", studentId: "sample-1", note: null, at: ago(2) },
    { id: "f2", questionId: "m-2", studentId: "sample-9", note: null, at: ago(15) },
  ];
  const students = ROSTER.map(
    ([name, predicted, week, last, open, late, slip], i): RosterStudent => ({
      id: `sample-${i}`,
      clerkId: `sample-${i}`,
      name,
      first: name.split(" ")[0],
      track: "code",
      cohortId: null,
      predicted,
      week,
      lastActive: ago(last),
      flags: flags.filter((f) => f.studentId === `sample-${i}`).length,
      homeworkOpen: open,
      homeworkLate: late,
      homework: open || late ? "has" : "none",
      slip,
      slipFrom: null,
      away: null,
      nextAt:
        meets.find((s) => s.studentId === `sample-${i}` && Date.parse(s.end) > now)?.start ?? null,
      testDate: DATES[i % DATES.length],
    })
  );
  const base = sampleTutor(now, false);
  return {
    ...base,
    students,
    sessions: meets,
    flags,
    seats: base.seats && { ...base.seats, used: students.length },
  };
}
