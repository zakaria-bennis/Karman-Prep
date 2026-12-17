// The made-up students the website's portal pieces are drawn from (founder, 2026-12-17: the pictures
// are part of the page, not pasted screenshots, and show many students). Every name and number here is
// invented and the same on every visit. They follow the portals' own rules: a day log as the student
// portal keeps it (progressData.ts), the parent's practice line (studyLine.ts), the tutor's "Quiet"
// (QUIET_DAYS in lib/tutor-portal/rules.ts) and the school's "Quiet" (needOf in lib/school/insights.ts).
import type { DayLog, Student } from "@/app/dashboard/student/_portal/progressData";
import { compare, daysOf } from "@/app/dashboard/parent/_portal/studyDays";

/** The same "random" number every time for the same place and purpose. */
const noise = (n: number, k: number) => {
  const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A few of the portal's 72 skills (src/lib/skills/ids72.ts), and the level each sample is at, as
 *  a place in the portals' LEVELS (Not started, Learning, Understanding, Proficient). */
const SKILLS: [string, number][] = [
  ["Solving quadratic equations", 1],
  ["Boundaries: sentences", 2],
  ["Transitions: contrast", 3],
  ["Slope and rate of change", 2],
  ["Text structure", 1],
  ["Percentages", 3],
  ["Verb tense", 2],
  ["Systems of linear equations", 1],
];

/** One day of practice: questions, right answers and what it was made of follow the minutes (an
 *  answer counts its own time, two minutes at most, so a question is a minute or so). */
function dayOf(day: number, minutes: number, byNow?: number): DayLog {
  const questions = minutes ? Math.max(4, Math.round(minutes * (0.72 + noise(day, 11) * 0.22))) : 0;
  return {
    day,
    questions,
    correct: Math.round(questions * (0.64 + noise(day, 12) * 0.24)),
    minutes,
    byNow: byNow ?? Math.round(minutes * (0.45 + noise(day, 13) * 0.3)),
    daily10: questions >= 10 && noise(day, 14) > 0.2,
    exam: 0,
    pace: minutes ? 70 : 0,
    sets: minutes > 25 ? Math.floor(minutes / 25) : 0,
    fives: 0,
    challenge: minutes > 0 && noise(day, 15) > 0.55,
  };
}

/** The parent's sample student: forty days, most with 25 to 60 minutes and a rest day now and then;
 *  this week a little ahead of last week at this time of day, with a day off in it. Today is under
 *  way: its minutes are the ones so far. */
export function parentStudent(): Student {
  const WEEK = [48, 0, 57, 66, 52, 74, 31];
  const log = Array.from({ length: 40 }, (_, day) => {
    const m =
      day >= 33 ? WEEK[day - 33] : noise(day, 7) < 0.16 ? 0 : Math.round(22 + noise(day, 8) * 38);
    return dayOf(day, m, day === 39 ? m : undefined);
  });
  return { label: "Website sample", days: 39, exams: [], now: 0, testIn: 61, log };
}

export interface SkillRow {
  skill: string;
  level: number;
  right: number;
  of: number;
}

/** What one day's questions were spent on, as the parent's Day page lists them: the skill, its
 *  level, right of asked. The rows add up to the day's questions and right answers. */
export function skillsOn(l: DayLog): SkillRow[] {
  if (!l.questions) return [];
  const parts = l.questions >= 18 ? 3 : l.questions >= 8 ? 2 : 1;
  const rows: SkillRow[] = [];
  let leftQ = l.questions;
  let leftR = l.correct;
  for (let i = 0; i < parts; i++) {
    const [skill, level] = SKILLS[(l.day * 3 + i * 5) % SKILLS.length];
    const last = i === parts - 1;
    const of = last ? leftQ : Math.round(l.questions / parts);
    const right = last ? leftR : Math.min(of, leftR, Math.round((l.correct / l.questions) * of));
    rows.push({ skill, level, right, of });
    leftQ -= of;
    leftR -= right;
  }
  return rows;
}

/* ---------- a roster ---------- */

const FIRST = [
  "Amara",
  "Ben",
  "Chloe",
  "Daniel",
  "Elif",
  "Farah",
  "Gabe",
  "Hana",
  "Isaiah",
  "Jade",
  "Kofi",
  "Lena",
  "Mateo",
  "Nadia",
  "Owen",
  "Priya",
  "Quinn",
  "Rosa",
  "Samir",
  "Talia",
  "Uma",
  "Victor",
  "Wren",
  "Xavier",
  "Yasmin",
  "Zane",
  "Aiden",
  "Bianca",
  "Caleb",
  "Divya",
  "Ethan",
  "Fatima",
];
const LAST = [
  "Okafor",
  "Whitfield",
  "Nguyen",
  "Reyes",
  "Kaya",
  "Siddiqui",
  "Thornton",
  "Sato",
  "Brooks",
  "Morales",
  "Mensah",
  "Fischer",
  "Alvarez",
  "Haddad",
  "Gallagher",
  "Raman",
  "Delaney",
  "Jimenez",
  "Patel",
  "Cohen",
  "Krishnan",
  "Lindqvist",
  "Hollis",
  "Dubois",
  "Rahimi",
  "Mitchell",
  "Park",
  "Rossi",
  "Ware",
  "Menon",
  "Cho",
  "Diallo",
];

export interface RosterStudent {
  id: number;
  name: string;
  /** The class ("Period 2") or the kind of student ("Private"). */
  group: string;
  /** Minutes a day for the last fourteen days, today (so far) last. */
  days: number[];
  /** The same days' minutes up to this time of day, for "this time last week" (studyLine.ts). */
  byNow: number[];
  /** Questions a day, for the same days. */
  questions: number[];
  /** Days since the last practice: 0 when there was practice today. */
  since: number;
  /** A skill under half right lately (the school's "Stuck"), or none. */
  stuck: string | null;
  predicted: number;
}

/** A roster of `count` students over `groups`, the same every time for the same `seed`. Every ninth
 *  student has not practiced for over a week, so reads as quiet in both portals. */
export function rosterOf(count: number, groups: readonly string[], seed: number): RosterStudent[] {
  return Array.from({ length: count }, (_, n) => {
    const r = (k: number) => noise(n + seed * 101, k);
    // most of a class is ahead of last week, some behind: a school that uses it, not a crisis
    const kind = n % 9 === 4 ? "quiet" : r(1) < 0.35 ? "rising" : r(1) < 0.5 ? "falling" : "steady";
    const base = 18 + r(2) * 34;
    const quietFor = kind === "quiet" ? 8 + Math.floor(r(3) * 5) : 0;
    const days: number[] = [];
    for (let i = 0; i < 14; i++) {
      const f =
        kind === "rising" ? 0.55 + i / 13 : kind === "falling" ? 1.35 - i / 14 : 0.85 + i / 40;
      const rest = r(10 + i) < (kind === "steady" ? 0.14 : 0.22);
      days.push(13 - i < quietFor || rest ? 0 : Math.round(base * f * (0.55 + r(30 + i))));
    }
    // by now, late in the afternoon, about half the class has practiced today
    days[13] = kind !== "quiet" && r(4) < 0.5 ? Math.round(9 + r(5) * 26) : 0;
    // a student who practiced on none of the last two days did on the day before (no one else is quiet)
    if (kind !== "quiet" && !days[13] && !days[12] && !days[11]) days[11] = Math.round(base);
    // a quiet student's last practice was the day before the quiet began
    if (kind === "quiet") days[13 - quietFor] ||= Math.round(base);
    const byNow = days.map((m, i) => (i === 13 ? m : Math.round(m * (0.4 + r(50 + i) * 0.35))));
    const questions = days.map((m, i) =>
      m ? Math.max(3, Math.round(m * (0.7 + r(70 + i) * 0.25))) : 0
    );
    let since = 0;
    for (let i = 13; i >= 0 && days[i] === 0; i--) since++;
    return {
      id: n,
      // 32 of each: past the 32nd student the surname moves on one, so no name comes twice
      name: `${FIRST[(n * 7 + seed) % FIRST.length]} ${LAST[(n * 11 + seed * 3 + Math.floor(n / FIRST.length)) % LAST.length]}`,
      group: groups[n % groups.length],
      days,
      byNow,
      questions,
      since,
      stuck: kind !== "quiet" && n % 11 === 7 ? SKILLS[(n + seed) % SKILLS.length][0] : null,
      predicted: Math.round((980 + r(6) * 480) / 10) * 10,
    };
  });
}

/** One student starts, or adds to, today's practice: the life of a school afternoon. */
export function practice(s: RosterStudent, minutes: number): RosterStudent {
  const days = s.days.slice();
  const byNow = s.byNow.slice();
  const questions = s.questions.slice();
  days[13] += minutes;
  byNow[13] = days[13];
  questions[13] += Math.max(1, Math.round(minutes * 0.8));
  return { ...s, days, byNow, questions, since: 0 };
}

/** This week against last week at this time of day, in minutes: the parent line's own sum. */
export function weekTrend(s: RosterStudent): number {
  const log: DayLog[] = s.days.map((minutes, day) => ({
    day,
    questions: s.questions[day],
    correct: 0,
    minutes,
    byNow: s.byNow[day],
    daily10: false,
    exam: 0,
    pace: 0,
    sets: 0,
    fives: 0,
    challenge: false,
  }));
  const { now, before } = compare(daysOf({ log, days: 13 }), 7);
  return now - (before ?? 0);
}
