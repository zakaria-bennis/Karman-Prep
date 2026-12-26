// Georgia's Freshman Index: the one number its public universities make from a GPA and an SAT score, and the lowest
// each of four takes. The formula and the minimums are the University System's own, for students who start between
// fall 2027 and summer 2028 (docs/search/states/georgia.md).
import type { Admits } from "./types";

export type Student = { score: number; gpa: number };
export const GPA = { min: 2, max: 4, step: 0.05, start: 3 } as const;

/** 500 × GPA + 1.06 × SAT − 74. The part no grade earns is counted with the score, and nothing is rounded up. */
export function indexOf({ score, gpa }: Student) {
  const grades = Math.round(gpa * 500);
  const total = Math.floor(grades + 1.06 * score - 74 + 1e-6);
  return { grades, sat: total - grades, total };
}
/** The highest there is, a 4.0 and a 1600: the bar's whole width. */
export const INDEX_TOP = indexOf({ score: 1600, gpa: 4 }).total;

export type Asks = Pick<Admits, "name" | "logo" | "shape"> & {
  /** Its name where there is little room. */
  short: string;
  gpa: number;
  index: number;
  reading: number;
  math: number;
};
/** The four that ask everyone for a score and print the lowest one, lowest index first. */
export const ASKS: readonly Asks[] = [
  {
    name: "Georgia Southern University",
    short: "Georgia Southern",
    logo: "georgiasouthern",
    shape: 3.571,
    gpa: 2.5,
    index: 2090,
    reading: 480,
    math: 440,
  },
  {
    name: "Kennesaw State University",
    short: "Kennesaw State",
    logo: "kennesaw",
    shape: 1.06,
    gpa: 3,
    index: 2200,
    reading: 500,
    math: 490,
  },
  {
    name: "Georgia State University",
    short: "Georgia State",
    logo: "gsu",
    shape: 1.226,
    gpa: 2.75,
    index: 2500,
    reading: 480,
    math: 440,
  },
  {
    name: "Augusta University",
    short: "Augusta",
    logo: "augusta",
    shape: 1.725,
    gpa: 3,
    index: 2500,
    reading: 480,
    math: 440,
  },
];

/** The lowest score a university takes with this GPA, or null when the GPA is under what it asks. */
export function needed(at: Asks, gpa: number): number | null {
  if (gpa < at.gpa - 1e-6) return null;
  const sections = at.reading + at.math;
  for (let score = sections; score <= 1600; score += 10)
    if (indexOf({ score, gpa }).total >= at.index) return score;
  return null;
}

/** What a university asks of each section, whatever the GPA. */
export const sectionsSay = ({ reading, math }: Asks) =>
  `At least ${reading} in Reading and Writing and ${math} in Math`;

/** The next score that meets one more minimum with the same GPA. */
export function nextNeeded({ score, gpa }: Student): number | null {
  const more = ASKS.map((at) => needed(at, gpa)).filter((n): n is number => n !== null);
  return more.filter((n) => n > score).sort((a, b) => a - b)[0] ?? null;
}
