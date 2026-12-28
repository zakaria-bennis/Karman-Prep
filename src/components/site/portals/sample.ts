// The made-up students the website's portal pieces are drawn from (founder, 2026-12-17: the pictures
// are part of the page, not pasted screenshots, and show many students). Every name and number here is
// invented and the same on every visit. They follow the portals' own rules: this time last week (studyLine.ts) and
// the school's "Quiet" (needOf in lib/school/insights.ts).

/** The same "random" number every time for the same place and purpose. */
const noise = (n: number, k: number) => {
  const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A few of the portal's 72 skills (src/lib/skills/ids72.ts), and the level each sample is at, as
 *  a place in the portals' LEVELS (Not started, Bronze, Silver, Gold). */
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
  /** The class ("Period 2"). */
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
}

/** Students on each wall: five across on a laptop, three on a tablet, two on a phone, so every row
 *  is full (coordinator, 2026-12-17; portals.css .kpw-wall). */
export const WALL = 30;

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
