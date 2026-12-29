// The college scores page (/sat-scores-for-colleges): its words, and how the list is put in order. The
// numbers are the ones the exam report already uses (src/lib/marketing/college-sat.ts), from the U.S.
// Department of Education's College Scorecard: the average SAT of the students a college admitted. It is an
// average, never a cutoff, and the page says so.
import { COLLEGE_SAT, type CollegeSat } from "@/lib/marketing/college-sat";
import { absentFor, SHORT_NAMES, wordsOf, type Absent } from "./college-names";

/** The day the numbers were read from College Scorecard (college-sat.ts). */
export const COLLEGES_READ = "2026-11-28";
export const COLLEGE_COUNT = COLLEGE_SAT.length;

/** Every college, highest average first; a tie goes to the one that admits fewer, then by name. */
export const COLLEGES: readonly CollegeSat[] = [...COLLEGE_SAT].sort(
  (a, b) => b.sat - a.sat || a.admits - b.admits || a.name.localeCompare(b.name)
);

export const STATES: readonly string[] = [...new Set(COLLEGES.map((c) => c.state))].sort();

/** The SAT's own ends, and its step: scores move in tens. */
export const SCORE = { min: 400, max: 1600, step: 10, start: 1200 } as const;

/** The digits of what was typed, as 0 to 9: an Arabic, Urdu, Hindi or Bengali keyboard types its own. */
export const scoreDigits = (typed: string): string =>
  typed
    .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/[\u0966-\u096F\u09E6-\u09EF]/g, (c) => String((c.charCodeAt(0) & 15) - 6))
    .replace(/\D/g, "");

/** What someone typed, as a score the SAT can give, or null while it is not one yet. */
export function readScore(typed: string): number | null {
  if (!/^\d{3,4}$/.test(typed.trim())) return null;
  const n = Number(typed);
  return n < SCORE.min || n > SCORE.max ? null : Math.round(n / SCORE.step) * SCORE.step;
}

/** Whether what is typed so far could still become a score, so nothing is said of it yet: "1", "12", "128". */
export const startsScore = (typed: string): boolean =>
  /^(?:|[4-9]\d?|1(?:[0-5]\d?|60?)?)$/.test(typed.trim());

const NAMES = new Map(COLLEGES.map((c) => [c.id, wordsOf(`${c.name} ${SHORT_NAMES[c.id] ?? ""}`)]));

/** The colleges a search means: each word typed starts a word of the name, or of a short name students use. */
export function findColleges(query: string, state: string): CollegeSat[] {
  const typed = wordsOf(query);
  return COLLEGES.filter(
    (c) =>
      (!state || c.state === state) &&
      typed.every((w) => NAMES.get(c.id)!.some((name) => name.startsWith(w)))
  );
}

/** What to say when a search has no answer on the list, or only part of one. */
export function searchNote(query: string, state: string): string | null {
  const here = findColleges(query, state).length > 0;
  const anywhere = here || findColleges(query, "").length > 0;
  const college = absentFor(query, anywhere);
  if (college) return COLLEGE_SCORES.absent[college.why](college.name);
  if (here) return null;
  return anywhere ? COLLEGE_SCORES.elsewhere(state) : COLLEGE_SCORES.none;
}

/** Where a score falls in a list ordered highest first: the number of colleges whose average is above it. */
export const placeOf = (score: number, list: readonly CollegeSat[]) =>
  list.filter((c) => c.sat > score).length;

/** The goal a rule or an average sets: the next score the SAT gives at or above it, or none when the
 *  student is there already. */
export const goalFor = (needs: number, score: number): number | null =>
  needs > score ? Math.min(SCORE.max, Math.ceil(needs / SCORE.step) * SCORE.step) : null;

export const COLLEGE_SCORES = {
  title: `Average SAT scores at ${COLLEGE_COUNT} colleges | Karman Prep`,
  description: `Type your SAT score and see where it falls among ${COLLEGE_COUNT} U.S. colleges: the average SAT score of admitted students and the share of applicants each one admits.`,
  headline: "What SAT score do you need for your college?",
  text: `Type your score to see where it falls among ${COLLEGE_COUNT} colleges.`,
  yours: "Your SAT score",
  wrong: `SAT scores run from ${SCORE.min} to ${SCORE.max}, in steps of ${SCORE.step}.`,
  search: "Find a college",
  state: "State",
  everyState: "Every state",
  columns: ["College", "Average SAT", "Admits"],
  mark: "Your score",
  noScore: "I don't have a score yet",
  plan: "Get your study plan",
  portal: "Go to my portal",
  planFor: (goal: number | null) => (goal ? `Get a study plan for ${goal}` : "Get your study plan"),
  hint: "Tap a college to make it your goal.",
  aim: (name: string, average: number, score: number) =>
    score >= average
      ? `You're at or above the average at ${name}, which is ${average}.`
      : `The average at ${name} is ${average}. That's ${goalFor(average, score)! - score} points to go.`,
  none: "That college isn't on this list. Check the spelling. We list colleges with 12,000 students or more, and smaller ones that admit 35% of applicants or fewer.",
  elsewhere: (state: string) => `No match in ${state}. Choose "Every state" to see the rest.`,
  absent: {
    unread: (name) =>
      `${name} isn't on this list, because it doesn't consider SAT scores when it decides who to admit. That goes for every campus.`,
    unreported: (name) =>
      `${name} isn't on this list, because College Scorecard has no average SAT score for it.`,
    small: (name) => `${name} isn't on this list, because it has fewer than 4,000 students.`,
  } satisfies Record<Absent["why"], (name: string) => string>,
  above: (n: number, all: number) =>
    n === 0
      ? "Your score is below the average at every college shown."
      : n === all
        ? "Your score is at or above the average at every college shown."
        : `Your score is at or above the average at ${n} of the ${all} colleges shown.`,
  /** The pages about one state, and the list of countries: small, at the side of the free test. */
  states: "What a score is worth in",
  abroad: "SAT scores outside the U.S.",
  more: "More about scores",
  source: [
    "These are averages of admitted students, not cutoffs, from the U.S. Department of Education's",
    "College Scorecard",
  ],
  sourceAt: "https://collegescorecard.ed.gov",
  test: {
    headline: "Don't have a score yet?",
    text: "Take one full-length practice test free. You'll see your true score and the skills that cost you the most points.",
  },
  button: "Take a free practice test",
} as const;
