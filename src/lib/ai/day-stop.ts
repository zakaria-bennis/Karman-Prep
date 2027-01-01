/*
 * The most the AI may cost in a day: it grows with the students who are practicing (founder, 2026-12-31: "the
 * rate should be dynamic based on the number of users"). The day stops at 1 cent for each student who answered
 * a question in the last seven days, never below $20 and never above $100. These three numbers live here alone,
 * and a setting changes each. Pure; the count is kept by watch-spending.ts.
 */

/** AI_DAY_LEAST, in dollars. */
const LEAST = 20;
/** AI_DAY_STUDENT_CENTS, in cents for each active student. */
const STUDENT_CENTS = 1;
/** AI_DAY_MOST, in dollars. It wins over the least, so 0 stops every part that has a stop. */
const MOST = 100;

/** From this share of the stop on, the founder is told. */
export const NEAR = 0.8;

export interface DayStop {
  /** Millionths of a dollar, like every cost. */
  micros: number;
  /** Active students at the last count. Null: never counted, or the count could not be read. */
  students: number | null;
  /** Why it is that high, in a sentence. */
  why: string;
}

type Env = Record<string, string | undefined>;
/** A setting that is empty or odd counts as not set. */
const number = (said: string | undefined, otherwise: number): number => {
  const n = Number(said);
  return said?.trim() && Number.isFinite(n) && n >= 0 ? n : otherwise;
};

/** "$50", and "$0.12" where there are cents. */
export const money = (micros: number): string => {
  const cents = Math.round(micros / 10_000);
  const digits = cents % 100 ? 2 : 0;
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
};

export function dayStop(env: Env, students: number | null): DayStop {
  const least = Math.round(number(env.AI_DAY_LEAST, LEAST) * 1_000_000);
  const most = Math.round(number(env.AI_DAY_MOST, MOST) * 1_000_000);
  const cents = number(env.AI_DAY_STUDENT_CENTS, STUDENT_CENTS);
  const each = Math.round((students ?? 0) * cents * 10_000);
  const micros = Math.min(most, Math.max(least, each));
  if (students === null)
    return {
      micros,
      students,
      why: `The active students could not be counted, so it is ${money(micros)}.`,
    };
  const who = `${students.toLocaleString("en-US")} ${students === 1 ? "student" : "students"} answered a question in the last 7 days`;
  const sum = `${who}. At ${cents} ${cents === 1 ? "cent" : "cents"} each, that is ${money(each)}`;
  const why =
    micros === each
      ? `${sum}.`
      : micros === most
        ? `${sum}, and a day never goes above ${money(most)}.`
        : `${sum}, and a day never stops below ${money(least)}.`;
  return { micros, students, why };
}
