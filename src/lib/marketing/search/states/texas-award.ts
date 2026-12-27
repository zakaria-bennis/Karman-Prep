// What a score pays at Texas Tech: its Presidential Merit Scholarship, a year, by SAT score and unweighted GPA.
// The table is the university's own, printed for the 2026-27 school year (docs/search/states/texas.md).

/** The least a student has: "3.86" is 3.86 up to 3.95. */
export type Gpa = 3 | 3.5 | 3.66 | 3.76 | 3.86 | 3.96;
export type Student = { score: number; gpa: Gpa };
export const GPAS: readonly Gpa[] = [3, 3.5, 3.66, 3.76, 3.86, 3.96];

/** Where each row of the table starts, and what it pays a year at each GPA, lowest GPA first. */
export const AWARDS: readonly (readonly [from: number, pays: readonly number[]])[] = [
  [1100, [1000, 1000, 1500, 3000, 4000, 5000]],
  [1200, [1000, 2000, 2500, 4000, 5000, 6000]],
  [1300, [1500, 2500, 3000, 4500, 5500, 6500]],
  [1400, [3000, 4000, 4500, 6000, 7000, 8000]],
  [1500, [4000, 5000, 5500, 7000, 8000, 9000]],
];
export const FIRST_ROW = AWARDS[0][0];

/** The row a score stands on, or -1 under the first one. */
export const rowOf = (score: number) => AWARDS.findLastIndex(([from]) => score >= from);

/** A year, or nothing where the score is under the table's first row. */
export function awardOf({ score, gpa }: Student): number | null {
  const row = AWARDS[rowOf(score)];
  return row ? row[1][GPAS.indexOf(gpa)] : null;
}

/** The next score that pays this student more with the same grades, and what it pays then. */
export function nextAward(student: Student): { score: number; pays: number } | null {
  const now = awardOf(student) ?? 0;
  for (const [from] of AWARDS) {
    if (from <= student.score) continue;
    const pays = awardOf({ ...student, score: from })!;
    if (pays > now) return { score: from, pays };
  }
  return null;
}
