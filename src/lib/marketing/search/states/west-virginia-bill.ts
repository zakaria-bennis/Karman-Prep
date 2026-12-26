// What a West Virginian's score pays toward one year at WVU: the state's PROMISE Scholarship, and WVU's own Climb
// Higher Scholarship. The rules and amounts are the state's and the university's (docs/search/states/west-virginia.md).

/** The least a student has: "3.5" is 3.50 up to 3.79. */
export type Gpa = 0 | 3 | 3.5 | 3.8;
export type Student = { score: number; gpa: Gpa };

export const PROMISE_SCORE = 1080;
export const TOP_SCORE = 1360;
/** A year, or the cost of tuition and mandatory fees if that is less. */
export const PROMISE_PAYS = 5500;
/** Morgantown, for a West Virginian who starts in fall 2027. The top level asks for the score as well. */
const CLIMB: Readonly<Record<Gpa, number>> = { 0: 0, 3: 2500, 3.5: 3500, 3.8: 4500 };
export const CLIMB_TOP = 6000;
/** The least a West Virginian pays at Morgantown in 2027-28, all that every student pays and the lowest college
 *  tuition: $12,764, down to the hundred so "at least" is true of everyone. */
export const BILL = 12_700;

export function billOf({ score, gpa }: Student) {
  const state = score >= PROMISE_SCORE && gpa >= 3 ? PROMISE_PAYS : 0;
  const wvu = score >= TOP_SCORE && gpa >= 3.8 ? CLIMB_TOP : CLIMB[gpa];
  return { state, wvu, left: BILL - state - wvu };
}

/** The next score that pays this student more, with the same grades, and how much more a year. */
export function nextOf(student: Student) {
  const now = billOf(student);
  for (const score of [PROMISE_SCORE, TOP_SCORE]) {
    if (score <= student.score) continue;
    const then = billOf({ ...student, score });
    const adds = then.state + then.wvu - now.state - now.wvu;
    if (adds > 0) return { score, adds };
  }
  return null;
}
