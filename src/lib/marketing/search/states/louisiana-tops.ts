// TOPS, Louisiana's scholarship: the award a score and a GPA bring, what it pays each semester, and what a score
// from May or June costs. Read on the state's and the universities' own pages, December 25, 2026
// (docs/search/states/louisiana.md). New each summer: the amounts, and the ACT score for Opportunity, which
// follows the state's average.

export type Level = "opportunity" | "performance" | "honors" | "excellence";
/** Lowest first. `gpa` is on the TOPS core courses. */
export const TOPS: readonly { level: Level; name: string; sat: number; gpa: number }[] = [
  { level: "opportunity", name: "TOPS Opportunity", sat: 1030, gpa: 2.5 },
  { level: "performance", name: "TOPS Performance", sat: 1130, gpa: 3.25 },
  { level: "honors", name: "TOPS Honors", sat: 1260, gpa: 3.5 },
  { level: "excellence", name: "TOPS Excellence", sat: 1390, gpa: 3.5 },
];
export type Gpa = 2.5 | 3.25 | 3.5;
export type When = "april" | "june";
export type School = "lsu" | "lafayette" | "tech";

/** What one term pays, in the order of TOPS. Louisiana Tech has three quarters a year; the others, two semesters. */
const PAYS: Readonly<Record<School, { terms: 2 | 3; pays: readonly number[] }>> = {
  lsu: { terms: 2, pays: [3731.49, 3931.49, 4131.49, 6000] },
  lafayette: { terms: 2, pays: [2703.48, 2903.48, 3103.48, 5573] },
  tech: { terms: 3, pays: [1851, 5953 / 3, 6353 / 3, 3578] },
};
export const YEARS = 4;

type Student = { score: number; gpa: Gpa; school: School; when: When };

const reached = (score: number, gpa: Gpa) =>
  TOPS.findLastIndex((t) => score >= t.sat && gpa >= t.gpa);

/** The terms of one kind of award: how many a year, how many are paid, and what each pays. */
export function termsOf(at: number, school: School, when: When) {
  const { terms, pays } = PAYS[school];
  // the state takes one semester off, or two quarters
  const paid = YEARS * terms - (when === "april" ? 0 : terms - 1);
  const each = at < 0 ? 0 : pays[at];
  return { terms, paid, each, total: Math.round(each * paid) };
}

export function topsOf({ score, gpa, school, when }: Student) {
  const at = reached(score, gpa);
  return { award: TOPS[at] ?? null, ...termsOf(at, school, when) };
}

/** The next score that pays more with these grades, and how much more over the four years. */
export function nextTops(student: Student) {
  const at = reached(student.score, student.gpa);
  const next = TOPS.findIndex((t, i) => i > at && t.sat > student.score && student.gpa >= t.gpa);
  if (next < 0) return null;
  const { school, when } = student;
  return {
    award: TOPS[next],
    more: termsOf(next, school, when).total - termsOf(at, school, when).total,
  };
}

/** The universities' own money for the class that starts in fall 2027: what a score brings over four years with a
 *  3.0 GPA. The awards given by interview are left out (louisiana.ts says so). */
export type Own = {
  name: string;
  logo?: string;
  shape?: number;
  url: string;
  steps: readonly { score: number; pays: number; housing?: true }[];
};
export const OWN: readonly Own[] = [
  {
    name: "University of Louisiana at Lafayette",
    logo: "ullafayette",
    shape: 0.934,
    url: "https://louisiana.edu/scholarship/prospective-students/freshman-scholarships",
    steps: [
      { score: 1130, pays: 10_000 },
      { score: 1300, pays: 24_000, housing: true },
      // its page prints $49,600: that has the pay of an optional job in it, up to $9,600
      { score: 1420, pays: 40_000, housing: true },
    ],
  },
  {
    name: "Louisiana Tech University",
    logo: "latech",
    shape: 3.113,
    url: "https://www.latech.edu/admissions/scholarships/freshman-scholarships.php",
    steps: [
      { score: 1130, pays: 8_000 },
      { score: 1200, pays: 12_000 },
      { score: 1260, pays: 16_000 },
      { score: 1330, pays: 20_000 },
      { score: 1390, pays: 24_000 },
      { score: 1420, pays: 32_000 },
      { score: 1450, pays: 36_000 },
    ],
  },
  {
    name: "LSU New Orleans",
    url: "https://www.lsuneworleans.edu/financial-aid/types/scholarships-and-awards",
    steps: [
      { score: 1030, pays: 4_000 },
      { score: 1200, pays: 12_000 },
      { score: 1230, pays: 16_000 },
      { score: 1360, pays: 20_000 },
    ],
  },
];
export function ownOf({ steps }: Own, score: number) {
  return {
    now: steps.findLast((s) => score >= s.score) ?? null,
    next: steps.find((s) => s.score > score) ?? null,
  };
}
