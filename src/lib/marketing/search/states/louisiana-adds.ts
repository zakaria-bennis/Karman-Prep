// What the same SAT score adds at two Louisiana universities that print their awards by score: Louisiana Tech (a
// year, for four years) and UL Lafayette (a semester, for eight). Each table is the university's own
// (docs/search/states/louisiana.md). The GPA here is the unweighted one on a transcript, not the TOPS core GPA.

/** The least unweighted GPA a student has: 0 stands for anything under 3.0. */
export type Gpa = 0 | 3 | 3.75;
export type Student = { score: number; gpa: Gpa };
export const GPAS: readonly Gpa[] = [0, 3, 3.75];

/** Louisiana Tech: where each row starts, its name, and what it pays a year with a 3.0 to 3.749 and with a 3.75
 *  or more. The first row pays only the higher GPA. */
export const TECH_ROWS: readonly (readonly [
  from: number,
  name: string,
  low: number | null,
  high: number,
])[] = [
  [1030, "Academic Choice", null, 1000],
  [1130, "Outstanding Student", 2000, 2500],
  [1200, "Outstanding Student", 3000, 3500],
  [1260, "Outstanding Student", 4000, 4500],
  [1330, "Outstanding Student", 5000, 5500],
  [1390, "Outstanding Student", 6000, 6500],
  [1420, "Deans' Scholarship", 8000, 8500],
  [1450, "Presidential", 9000, 9500],
];

/** UL Lafayette: where each award starts, its name, what it pays a semester, and what it adds toward housing.
 *  All three ask for a 3.0. */
export const UL_ROWS: readonly (readonly [
  from: number,
  name: string,
  pays: number,
  housing: number,
])[] = [
  [1130, "Cypress", 1250, 0],
  [1300, "Magnolia", 2000, 1000],
  [1420, "Live Oak", 3000, 2000],
];
export const UL_GPA = 3;

export type Adds = { name: string; pays: number; housing: number; from: number; to: number };

const techAt = (row: number, gpa: Gpa): number | null =>
  gpa >= 3.75 ? TECH_ROWS[row][3] : gpa >= 3 ? TECH_ROWS[row][2] : null;
const rowEnd = (rows: readonly (readonly [number, ...unknown[]])[], row: number) =>
  row + 1 < rows.length ? rows[row + 1][0] - 10 : 1600;

/** What Louisiana Tech pays this student a year, or nothing. */
export function techAdds({ score, gpa }: Student): Adds | null {
  const row = TECH_ROWS.findLastIndex(([from]) => score >= from);
  const pays = row < 0 ? null : techAt(row, gpa);
  if (pays === null) return null;
  const [from, name] = TECH_ROWS[row];
  return { name, pays, housing: 0, from, to: rowEnd(TECH_ROWS, row) };
}

/** What UL Lafayette pays this student a semester, or nothing. */
export function ulAdds({ score, gpa }: Student): Adds | null {
  const row = UL_ROWS.findLastIndex(([from]) => score >= from);
  if (row < 0 || gpa < UL_GPA) return null;
  const [from, name, pays, housing] = UL_ROWS[row];
  return { name, pays, housing, from, to: rowEnd(UL_ROWS, row) };
}

/** The next score that pays this student more at Louisiana Tech with the same grades. */
export function nextTech(student: Student): { score: number; adds: Adds } | null {
  for (const [from] of TECH_ROWS) {
    if (from <= student.score) continue;
    const adds = techAdds({ ...student, score: from });
    if (adds) return { score: from, adds };
  }
  return null;
}

/** The next score that pays this student more at UL Lafayette with the same grades. */
export function nextUl(student: Student): { score: number; adds: Adds } | null {
  for (const [from] of UL_ROWS) {
    if (from <= student.score) continue;
    const adds = ulAdds({ ...student, score: from });
    if (adds) return { score: from, adds };
  }
  return null;
}

/** The nearest score above this one that pays more at either. */
export function nextAdds(student: Student): number | null {
  const scores = [nextTech(student)?.score, nextUl(student)?.score].filter(
    (s): s is number => s !== undefined
  );
  return scores.length ? Math.min(...scores) : null;
}
