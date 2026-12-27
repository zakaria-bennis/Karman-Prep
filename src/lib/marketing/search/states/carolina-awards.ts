// What South Carolina pays a student for college: one of three scholarships, by score, GPA and class rank. The
// rules and amounts are the state's own (docs/search/states/south-carolina.md), for a resident at a four-year
// college in the state.

/** The least a student has: "3.5" is 3.50 up to 3.99. The state never rounds a GPA up. */
export type Gpa = 0 | 3 | 3.5 | 4;
export type Rank = "top6" | "top30" | "other";
export type Student = { score: number; gpa: Gpa; rank: Rank; major: boolean };
export type AwardName = "palmetto" | "life" | "hope";

/** The three scores that change something. */
export const LIFE_SCORE = 1100;
export const PALMETTO_SCORE = 1200;
export const PALMETTO_ANY_RANK = 1400;
export const SCORES = [LIFE_SCORE, PALMETTO_SCORE, PALMETTO_ANY_RANK] as const;

/** At most, each of the four years. */
const YEARS: Readonly<Record<AwardName, readonly number[]>> = {
  palmetto: [6700, 7500, 7500, 7500],
  life: [5000, 5000, 5000, 5000],
  hope: [2800, 0, 0, 0],
};
/** For an approved major, from the second year on, on top of LIFE or Palmetto Fellows. */
export const MAJOR_EXTRA = 2500;

export function awardOf({ score, gpa, rank }: Omit<Student, "major">): AwardName | null {
  if (score >= PALMETTO_SCORE && gpa >= 3.5 && rank === "top6") return "palmetto";
  if (score >= PALMETTO_ANY_RANK && gpa >= 4) return "palmetto";
  const met = [score >= LIFE_SCORE, gpa >= 3, rank !== "other"].filter(Boolean).length;
  if (met >= 2) return "life";
  return gpa >= 3 ? "hope" : null;
}

export type Year = { pays: number; extra: number };
export function yearsOf(award: AwardName | null, major: boolean): Year[] {
  return [0, 1, 2, 3].map((i) => ({
    pays: award ? YEARS[award][i] : 0,
    extra: major && i > 0 && (award === "life" || award === "palmetto") ? MAJOR_EXTRA : 0,
  }));
}
export const totalOf = (award: AwardName | null, major: boolean) =>
  yearsOf(award, major).reduce((sum, y) => sum + y.pays + y.extra, 0);

/** The next score that pays this student more, with everything else as it is. */
export function nextOf(student: Student) {
  const now = totalOf(awardOf(student), student.major);
  for (const score of SCORES) {
    if (score <= student.score) continue;
    const award = awardOf({ ...student, score });
    const adds = totalOf(award, student.major) - now;
    if (award && adds > 0) return { score, award, adds };
  }
  return null;
}
