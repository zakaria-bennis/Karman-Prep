// Kentucky's state scholarship, KEES, counts in ACT points. A regulation turns an SAT total into an ACT composite,
// and the law pays a bonus for each ACT point from 15 to 28. So the picture is a ruler with two edges: SAT points
// along one, ACT points along the other, and the dollars each notch pays. Every number is the state's own: the
// bonus and the grades table from KRS 164.7879, the SAT edge from 11 KAR 15:090, Section 7(4)
// (docs/search/states/kentucky.md).

/** One ACT point on the ruler: the SAT totals that count as it, and what it adds to each year of college. */
export type Notch = { act: number; from: number; to: number; pays: number };

/** Lowest first. The last one is "28 and above": every SAT total from 1300 up. */
export const NOTCHES: readonly Notch[] = [
  { act: 15, from: 830, to: 870, pays: 36 },
  { act: 16, from: 880, to: 910, pays: 71 },
  { act: 17, from: 920, to: 950, pays: 107 },
  { act: 18, from: 960, to: 980, pays: 143 },
  { act: 19, from: 990, to: 1020, pays: 179 },
  { act: 20, from: 1030, to: 1050, pays: 214 },
  { act: 21, from: 1060, to: 1090, pays: 250 },
  { act: 22, from: 1100, to: 1120, pays: 286 },
  { act: 23, from: 1130, to: 1150, pays: 321 },
  { act: 24, from: 1160, to: 1190, pays: 357 },
  { act: 25, from: 1200, to: 1220, pays: 393 },
  { act: 26, from: 1230, to: 1250, pays: 428 },
  { act: 27, from: 1260, to: 1290, pays: 464 },
  { act: 28, from: 1300, to: 1600, pays: 500 },
];
export const FIRST = NOTCHES[0];
export const LAST = NOTCHES[NOTCHES.length - 1];

/** The regulation's table prints 22 beside 1080, though it prints 21 beside 1070 and 1090 (read three times on the
 *  state's page, December 27, 2026). The ruler counts 1080 as 21, the lower one, and the page says so at 1080. */
export const ODD = { score: 1080, printed: 22, counted: 21 } as const;

/** The ACT composite an SAT total counts as, or null under the first notch. */
export function actOf(sat: number): number | null {
  const notch = [...NOTCHES].reverse().find((n) => sat >= n.from);
  return notch ? notch.act : null;
}
/** What an ACT composite adds to each year of college. */
export function bonusOf(act: number | null): number {
  if (act === null || act < FIRST.act) return 0;
  return NOTCHES[Math.min(act, LAST.act) - FIRST.act].pays;
}
const notchOf = (act: number | null) =>
  act === null || act < FIRST.act ? null : NOTCHES[Math.min(act, LAST.act) - FIRST.act];

export type Scores = { sat: number; act: number | null };
/** Which of the two scores KEES uses: the higher, once the SAT stands in ACT points. */
export function counted({ sat, act }: Scores) {
  const [bySat, byAct] = [notchOf(actOf(sat)), notchOf(act)];
  const notch = (byAct?.act ?? 0) > (bySat?.act ?? 0) ? byAct : bySat;
  const by: "sat" | "act" | "both" | "none" = !notch
    ? "none"
    : bySat?.act === byAct?.act
      ? "both"
      : notch === bySat
        ? "sat"
        : "act";
  return { by, notch, bySat, byAct, pays: notch?.pays ?? 0 };
}
/** The lowest SAT total that would raise the bonus, and by how much a year. Null at the top of the ruler. */
export function nextNotch(scores: Scores): { notch: Notch; togo: number; adds: number } | null {
  const now = counted(scores);
  const notch = NOTCHES.find((n) => n.act > (now.notch?.act ?? 0));
  return notch ? { notch, togo: notch.from - scores.sat, adds: notch.pays - now.pays } : null;
}

/** The grades part: what one year of high school at this GPA adds to each year of college. The law's table goes by
 *  tenths (and 2.75, 3.25, 3.75); these are the four the page offers. */
export const GRADES = [
  [2.5, 125],
  [3, 250],
  [3.5, 375],
  [4, 500],
] as const;
export type Gpa = (typeof GRADES)[number][0];
/** High school has four years, and each is counted by itself. */
export const YEARS = 4;
export function account(gpa: Gpa, scores: Scores) {
  const grades = GRADES.find(([at]) => at === gpa)![1] * YEARS;
  const score = counted(scores).pays;
  return { grades, score, year: grades + score, college: (grades + score) * YEARS };
}

/** Past the top of the ruler, three universities start paying by score. Each prints the GPA that goes with it, and
 *  what the same GPA earns with no score. Fall 2027's tables, each on the university's own page. */
export type Campus = {
  name: string;
  short: string;
  award: string;
  score: number;
  /** The unweighted GPA asked with the score. */
  gpa: string;
  pays: number;
  /** What stands beside it on the same table, as a sentence. */
  beside: string;
  url: string;
};
const UK =
  "https://studentsuccess.uky.edu/financial-aid-and-scholarships/academic-scholarships/incoming-freshmen-scholarships";
export const CAMPUSES: readonly Campus[] = [
  {
    name: "University of Kentucky",
    short: "UK",
    award: "Hardymon Scholarship",
    score: 1230,
    gpa: "3.30",
    pays: 3500,
    beside: "With no score it asks for a 3.50.",
    url: UK,
  },
  {
    name: "University of Kentucky",
    short: "UK",
    award: "Hardymon Scholarship, top step",
    score: 1300,
    gpa: "3.30",
    pays: 6500,
    beside: "With no score it asks for a 3.75.",
    url: UK,
  },
  {
    name: "Eastern Kentucky University",
    short: "EKU",
    award: "Regent's Award",
    score: 1310,
    gpa: "3.8",
    pays: 9000,
    beside: "A 3.8 with no score earns $7,000.",
    url: "https://www.eku.edu/tuition-and-aid/merit-scholarships/",
  },
  {
    name: "Western Kentucky University",
    short: "WKU",
    award: "Top automatic award",
    score: 1360,
    gpa: "3.80",
    pays: 7500,
    beside: "A 3.80 with no score earns $3,500.",
    url: "https://www.wku.edu/financialaid/scholarships/freshmenscholarships.php",
  },
];
/** The next university score above this one. */
export const nextCampus = (sat: number) => CAMPUSES.find((c) => c.score > sat) ?? null;
