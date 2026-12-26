// A made-up class for /dev/school: every name, number and question is invented.
import type { StudentCard } from "@/app/school/_portal/StudentOpen";
import type { AssignKit } from "@/app/school/_portal/assignKit";
import type { PieceView } from "@/app/school/_portal/Pieces";
import { DOMAINS72 } from "@/lib/school/skills72";
import { SKILLS72 } from "@/lib/skills/ids72";

export interface Problem {
  skillId: string;
  name: string;
  math: boolean;
  /** Students who keep missing the skill, all of them among the 20 who practiced. */
  who: string[];
  /** The mistake they share. */
  says: string;
  asks: string;
  choices: { text: string; picked: number; right?: boolean }[];
}

export const CLASS = [
  "Amara Osei", "Ben Carlisle", "Camila Duarte", "Devon Hughes", "Elif Aydin", "Finn O'Rourke",
  "Gabriela Santos", "Hiro Tanaka", "Imani Baptiste", "Jonah Feld", "Keisha Monroe", "Leo Marchetti",
  "Mina Rahimi", "Noah Lindqvist", "Olivia Park", "Pavel Novak", "Quinn Delaney", "Rosa Jimenez",
  "Samir Haddad", "Tessa Wolfe", "Uma Krishnan", "Victor Alonso", "Willa Frost", "Xavier Reed",
]; // prettier-ignore

const idOf = (name: string) => SKILLS72.find((k) => k.name === name)!.id;
const at = (...n: number[]) => n.map((i) => CLASS[i]);

/** How many practiced this week, and so answered each question below. */
export const ANSWERED = 20;

export const PROBLEMS: Problem[] = [
  {
    skillId: idOf("Percentages"),
    name: "Percentages",
    math: true,
    who: at(0, 1, 2, 3, 5, 6, 7, 8, 12, 14, 16, 17, 19, 23),
    says: "They take the 25% cut from the old price, not from the raised price.",
    asks: "A jacket costs $80. A store raises the price by 25% and then lowers the raised price by 25%. What is the final price of the jacket?",
    choices: [
      { text: "$75", picked: 6, right: true },
      { text: "$80", picked: 11 },
      { text: "$85", picked: 1 },
      { text: "$100", picked: 2 },
    ],
  },
  {
    skillId: idOf("Boundaries: sentences"),
    name: "Boundaries: sentences",
    math: false,
    who: at(3, 4, 5, 7, 10, 12, 14, 15, 17, 19, 20),
    says: "They join two complete sentences with only a comma.",
    asks: "The lighthouse at Cape Morrow was built in ______ still guides ships today.",
    choices: [
      { text: "1871, it", picked: 8 },
      { text: "1871. It", picked: 9, right: true },
      { text: "1871 it", picked: 2 },
      { text: "1871 and, it", picked: 1 },
    ],
  },
  {
    skillId: idOf("Factoring and expanding expressions"),
    name: "Factoring and expanding expressions",
    math: true,
    who: at(1, 2, 4, 6, 10, 12, 15, 16, 20),
    says: "After a minus sign, they change the sign of the first term only.",
    asks: "Which expression is equivalent to 5x − (2x − 3)?",
    choices: [
      { text: "3x + 3", picked: 11, right: true },
      { text: "3x − 3", picked: 7 },
      { text: "7x − 3", picked: 1 },
      { text: "7x + 3", picked: 1 },
    ],
  },
];

/** Look 3: every student is in one place, where they are stuck most (NEEDS agrees). */
export const GROUPS = [
  { problem: PROBLEMS[0], who: at(0, 2, 3, 5, 6, 8, 16, 23) },
  { problem: PROBLEMS[1], who: at(7, 10, 14, 17, 19, 20) },
  { problem: PROBLEMS[2], who: at(1, 4, 12, 15) },
];
export const QUIET = at(9, 11, 21, 22);
export const STEADY = at(13, 18);

export const LETTERS = ["S", "S", "M", "T", "W", "T", "F"];
export const DAYS = [6, 4, 13, 15, 11, 16, 9];

const card = (n: number, line: string, tries: boolean[] | null, byDay: number[]): StudentCard => ({
  seatId: `seat-${n}`,
  classId: "p2",
  className: "Period 2",
  name: CLASS[n],
  firstName: CLASS[n].split(" ")[0],
  need: tries ? "stuck" : "idle",
  line,
  week: {
    answered: byDay.reduce((a, b) => a + b, 0),
    right: tries ? 11 : 0,
    days: byDay.filter(Boolean).length,
    byDay,
  },
  stuck: tries && {
    skillId: idOf("Percentages"),
    name: line,
    right: tries.filter(Boolean).length,
    total: tries.length,
    tries,
  },
  domains: [],
  homework: [],
  exam: null,
  nudged: null,
  canNudge: true,
});
const [y, n] = [true, false];
export const NEEDS: StudentCard[] = [
  card(3, "Percentages", [n, n, y, n, n, n], [0, 6, 0, 9, 0, 9, 0]),
  card(10, "Boundaries: sentences", [n, y, n, n, n], [0, 0, 10, 0, 8, 6, 0]),
  card(16, "Percentages", [n, n, n, y, n, n, n], [5, 0, 9, 0, 0, 10, 0]),
  card(20, "Boundaries: sentences", [y, n, n, n], [0, 0, 0, 12, 0, 12, 0]),
  card(9, "No practice since December 2", null, [0, 0, 0, 0, 0, 0, 0]),
  card(21, "No practice since December 1", null, [0, 0, 0, 0, 0, 0, 0]),
];

export const PIECES: PieceView[] = [
  { id: "a", title: "Linear functions", kind: "math", test: false, line: "Due today", done: 17, of: 24, late: false },
  { id: "b", title: "Transitions: contrast", kind: "rw", test: false, line: "Due Tuesday", done: 6, of: 24, late: false },
]; // prettier-ignore

export const KIT: AssignKit = {
  today: "2026-12-11",
  domains: DOMAINS72.map((d) => ({
    id: d.id,
    label: d.label,
    math: d.section === "Math",
    skills: d.skills,
  })),
  examNote: null,
  classes: [
    {
      id: "p2",
      name: "Period 2",
      students: CLASS.map((name, i) => ({ seatId: `seat-${i}`, name, levels: "1".repeat(72) })),
      suggestions: PROBLEMS.map((p) => ({
        skillId: p.skillId,
        name: p.name,
        why: `${p.who.length} of ${CLASS.length} miss this`,
      })),
    },
  ],
};
export const seatOf = (name: string) => `seat-${CLASS.indexOf(name)}`;
