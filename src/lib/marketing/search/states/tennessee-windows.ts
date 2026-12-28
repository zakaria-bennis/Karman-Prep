// Tennessee has every public school junior sit the ACT or the SAT, so the question there is not whether to test but
// how long a better score still counts. Each award has its own last day: UT Knoxville stops at December of senior
// year, the state's HOPE Scholarship at the first day of college. A window is one award: the scores it pays at,
// and the day it stops taking new ones. Every score, dollar and day is the state's or the university's own
// (docs/search/states/tennessee.md).
import type { ClassOf } from "./types";

/** A score, and what it pays a year from there up. Guaranteed admission pays 0. */
export type Step = readonly [score: number, pays: number];
export type Window = {
  /** Who gives it. */
  by: string;
  /** What it is. */
  name: string;
  url: string;
  /** Lowest score first. */
  steps: readonly Step[];
  /** What it asks beside the score, as the end of "Asks 1300 ...". */
  with: string;
  /** "upTo": the most it pays. "atLeast": higher rows are not printed by SAT score. */
  money?: "upTo" | "atLeast";
  /** What the money is on top of. */
  over?: string;
  /** The last day a new score counts for students who start college in fall 2027: month and day, "MM-DD", in the
   *  senior year that begins in August. None: it counts until college starts. */
  closes?: string;
  /** That day in words, as the end of "counts until ...". */
  until: string;
  /** What the source says must be done by then. */
  rule: string;
  /** Whether it adds best sections from different test days: yes, no for the ACT, or it does not say. */
  best: "adds" | "one" | "unsaid";
  note?: string;
};

const COLLEGE_FOR_TN = "https://www.collegefortn.org";
/** In the order their windows close, the first to close first. */
export const WINDOWS: readonly Window[] = [
  {
    by: "UT Knoxville",
    name: "Guaranteed admission",
    url: "https://admissions.utk.edu/guaranteed-admission",
    steps: [[1160, 0]],
    with: "with Math 510 and Reading and Writing 500, and a 4.0 UT Core GPA or the top 10% of your class",
    closes: "11-01",
    until: "November 1",
    rule: "Apply by November 1",
    best: "adds",
  },
  {
    by: "Middle Tennessee",
    name: "Guaranteed scholarship",
    url: "https://www.mtsu.edu/financial-aid/wp-content/uploads/sites/42/2026/08/FINAL-draft-2027-2028-guide.pdf",
    steps: [[1100, 3500]],
    with: "and a 3.5 GPA",
    money: "atLeast",
    closes: "12-01",
    until: "December 1",
    rule: "Application and scores on file by December 1",
    best: "unsaid",
    note: "Its higher awards are printed by ACT score only.",
  },
  {
    by: "UT Knoxville",
    name: "Volunteer Scholarship",
    url: "https://onestop.utk.edu/scholarships/volunteer",
    steps: [
      [1300, 3000],
      [1360, 5000],
      [1490, 9000],
    ],
    with: "and a 3.8 UT Core GPA",
    closes: "12-31",
    until: "the end of December",
    rule: "Tests taken through December",
    best: "adds",
  },
  {
    by: "Tennessee Tech",
    name: "Presidential Scholars",
    url: "https://ouweb.tntech.edu/scholarships/tntech-scholarships-grants/freshman-admissions-scholarships-grants.php",
    steps: [
      [1130, 3000],
      [1200, 4000],
      [1360, 5000],
      [1530, 8000],
      [1570, 10000],
    ],
    with: "and a 3.40 GPA, or a 3.75 from 1360 up",
    closes: "01-15",
    until: "January 15",
    rule: "Apply by December 15, scores at Tech by January 15",
    best: "one",
  },
  {
    by: "Memphis",
    name: "Merit scholarship",
    url: "https://www.memphis.edu/scholarships/pdfs/2027_cohort_in_state_freshman_scholarship_opportunities_web.pdf",
    steps: [
      [1100, 3500],
      [1160, 5000],
      [1300, 6000],
      [1390, 7000],
    ],
    with: "and a 3.25 GPA",
    closes: "03-01",
    until: "March 1",
    rule: "Updated scores through March 1",
    best: "adds",
  },
  {
    by: "East Tennessee State",
    name: "Academic Performance Scholarship",
    url: "https://www.etsu.edu/financial-aid-and-scholarships/scholarships/aps/aps_freshmen.php",
    steps: [
      [1200, 2000],
      [1230, 3000],
      [1260, 4000],
      [1360, 5000],
    ],
    with: "and a 3.5 GPA, or a 3.9 for the top award",
    until: "two weeks into your first term",
    rule: "Scores at ETSU before the 14th day of your first term",
    best: "unsaid",
    note: "With a 4.0 GPA, 1100 is enough for the first award.",
  },
  {
    by: "The state",
    name: "HOPE Scholarship",
    url: `${COLLEGE_FOR_TN}/tennessee-hope-scholarship-3/`,
    steps: [[1060, 4500]],
    with: "or a 3.0 GPA in its place",
    money: "upTo",
    until: "your first day of college",
    rule: "Any national or state test date before your first day of college",
    best: "one",
  },
  {
    by: "The state",
    name: "General Assembly Merit Scholarship",
    url: `${COLLEGE_FOR_TN}/general-assembly-merit-scholarship/`,
    steps: [[1330, 1000]],
    with: "and a 3.75 GPA",
    money: "upTo",
    over: "HOPE",
    until: "your first day of college",
    rule: "Any national or state test date before your first day of college",
    best: "one",
  },
];

/** The senior year a class's calendar runs over: from August to the August college starts. */
const START = "08-01";
const DAY = 86_400_000;
const stamp = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
/** The day a window closes for a class, as a date. The class of 2028's are the class of 2027's a year on: no
 *  university has printed them yet, and the page says so. */
export function closesOn(w: Window, year: ClassOf): string | null {
  if (!w.closes) return null;
  return `${w.closes >= START ? year - 1 : year}-${w.closes}`;
}
/** Where a day falls in a class's senior year: 0 at its first of August, 1 at the first of the next one. Before
 *  it (a junior) is below 0. */
export const place = (iso: string, year: ClassOf) =>
  (stamp(iso) - stamp(`${year - 1}-${START}`)) / (365 * DAY);
/** How far along the year a window runs: to its last day, or the whole of it. */
export const reach = (w: Window, year: ClassOf) => {
  const last = closesOn(w, year);
  return last ? Math.min(1, place(last, year)) : 1;
};

export type Student = { score: number; year: ClassOf; today: string };
/** What one window does for a student: the step the score stands on, the next one, and whether a new score would
 *  still count there. */
export function windowFor(w: Window, { score, year, today }: Student) {
  const on = w.steps.filter(([needs]) => score >= needs).at(-1) ?? null;
  const next = w.steps.find(([needs]) => score < needs) ?? null;
  const last = closesOn(w, year);
  return { on, next, togo: next ? next[0] - score : 0, open: !last || today <= last };
}

/** How many windows the score has switched on. */
export const switchedOn = (score: number) => WINDOWS.filter((w) => score >= w.steps[0][0]).length;

/** The nearest score that would add something where a new score still counts: the fewest points first, and of
 *  two the same distance away, the one that pays more. */
export function nextUp(student: Student): { window: Window; step: Step; togo: number } | null {
  let best: { window: Window; step: Step; togo: number } | null = null;
  for (const window of WINDOWS) {
    const { next, togo, open } = windowFor(window, student);
    if (!next || !open) continue;
    if (!best || togo < best.togo || (togo === best.togo && next[1] > best.step[1]))
      best = { window, step: next, togo };
  }
  return best;
}

/** Every score on the page that starts or raises something, lowest first. */
export const SCORES: readonly number[] = [
  ...new Set(WINDOWS.flatMap((w) => w.steps.map(([needs]) => needs))),
].sort((a, b) => a - b);
