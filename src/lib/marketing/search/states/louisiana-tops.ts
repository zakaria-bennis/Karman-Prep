// TOPS, Louisiana's scholarship, as a flight of five steps. The state sets each award by ACT score, and its
// student aid office (LOSFA) prints the SAT score that equals each one. Each step also asks for a core GPA, and a
// score that comes after the March SAT of senior year costs one semester. Read on LOSFA's own pages
// (docs/search/states/louisiana.md).

const LOSFA = "https://losfa.laregents.edu/tops";

export type StepName = "Tech" | "Opportunity" | "Performance" | "Honors" | "Excellence";
/** The least core GPA a student has: 2 stands for anything under 2.5. */
export type Gpa = 2 | 2.5 | 3.25 | 3.5;
/** By the March SAT of senior year, or in May or June of it. */
export type When = "march" | "late";
export type Student = { score: number; gpa: Gpa; when: When };

export type Step = {
  name: StepName;
  /** The SAT score LOSFA prints for it. */
  score: number;
  /** The ACT score the state sets it by. */
  act: number;
  /** The core GPA it asks for. */
  gpa: number;
  /** The full-time semesters it pays for, where LOSFA's Q&A says so. */
  semesters?: number;
  url: string;
};

/** LOSFA prints two SAT scores for Excellence: 1390 on its score page, 1400 in its Q&A of April 2026. The page
 *  counts the one that is sure, and says so between the two. */
export const EXCELLENCE = { sure: 1400, printed: 1390 } as const;

/** Lowest first. */
export const STEPS: readonly Step[] = [
  { name: "Tech", score: 920, act: 17, gpa: 2.5, url: `${LOSFA}/tops-tech/` },
  {
    name: "Opportunity",
    score: 1030,
    act: 20,
    gpa: 2.5,
    semesters: 8,
    url: `${LOSFA}/the-tops-opportunity-award/`,
  },
  {
    name: "Performance",
    score: 1130,
    act: 23,
    gpa: 3.25,
    semesters: 8,
    url: `${LOSFA}/the-tops-performance-award/`,
  },
  {
    name: "Honors",
    score: 1260,
    act: 27,
    gpa: 3.5,
    semesters: 8,
    url: `${LOSFA}/the-tops-honors-award/`,
  },
  {
    name: "Excellence",
    score: EXCELLENCE.sure,
    act: 31,
    gpa: 3.5,
    url: `${LOSFA}/the-tops-excellence-award/`,
  },
];
export const GPAS: readonly Gpa[] = [2, 2.5, 3.25, 3.5];
export const FIRST_SCORE = STEPS[0].score;
/** The least core GPA any award takes. */
export const FIRST_GPA = STEPS[0].gpa;

/** The step a score stands on by itself, whatever the grades: -1 under the first. */
export const stepAt = (score: number) => STEPS.findLastIndex((s) => score >= s.score);

/** The step this student stands on: the highest one whose score and core GPA they both have. -1 with none. */
export const stepOf = ({ score, gpa }: Pick<Student, "score" | "gpa">) =>
  STEPS.findLastIndex((s) => score >= s.score && gpa >= s.gpa);

/** What keeps a student off a step: nothing, the score, the grades, or both. */
export function holds(step: Step, { score, gpa }: Pick<Student, "score" | "gpa">) {
  const [short, low] = [score < step.score, gpa < step.gpa];
  return short && low ? "both" : short ? "score" : low ? "gpa" : null;
}

/** The next step up that more points alone would reach with these grades, and how many points. */
export function nextStep(student: Pick<Student, "score" | "gpa">): {
  step: Step;
  togo: number;
} | null {
  const step = STEPS.find((s, i) => i > stepOf(student) && holds(s, student) === "score");
  return step ? { step, togo: step.score - student.score } : null;
}

/** The step just above the one this student stands on, and what it still asks of them. */
export function above(student: Pick<Student, "score" | "gpa">) {
  const step = STEPS[stepOf(student) + 1];
  const held = step && holds(step, student);
  return step && held ? { step, held } : null;
}

/** The highest step the score has reached and the grades have not. */
export function gpaShort(student: Pick<Student, "score" | "gpa">): Step | null {
  return STEPS.findLast((s, i) => i > stepOf(student) && holds(s, student) === "gpa") ?? null;
}

/** True between LOSFA's two scores for Excellence, for a student whose grades reach it. */
export const unsure = ({ score, gpa }: Pick<Student, "score" | "gpa">) =>
  score >= EXCELLENCE.printed && score < EXCELLENCE.sure && gpa >= STEPS[4].gpa;

/** The semesters the award pays for and the ones a late score leaves, where LOSFA says how many there are. */
export function semestersOf(student: Student): { of: number; paid: number } | null {
  const step = STEPS[stepOf(student)];
  if (!step?.semesters) return null;
  return { of: step.semesters, paid: step.semesters - (student.when === "late" ? 1 : 0) };
}
