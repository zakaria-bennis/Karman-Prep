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

/** What someone typed, as a score the SAT can give, or null while it is not one yet. */
export function readScore(typed: string): number | null {
  if (!/^\d{3,4}$/.test(typed.trim())) return null;
  const n = Number(typed);
  return n < SCORE.min || n > SCORE.max ? null : Math.round(n / SCORE.step) * SCORE.step;
}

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
  wrong: `SAT scores run from ${SCORE.min} to ${SCORE.max}.`,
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
  none: `That college isn't on this list. Check the spelling, or read "Why isn't my college here?" below.`,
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
  read: {
    headline: "How to read these scores",
    items: [
      [
        "Is the average the score I need?",
        "No. It's an average, so it isn't a cutoff: some admitted students scored below it. A score at or above it is a good target.",
      ],
      [
        "When does my score help the most?",
        "When it's at or above the college's average. Each college sets its own rule for the SAT, and it can change from year to year, so read its admissions page before you apply.",
      ],
      [
        "Why isn't my college here?",
        "This list has colleges with 12,000 students or more, and colleges with 4,000 or more that admit 35% of applicants or fewer. Some have no average in College Scorecard, such as Arizona State and Caltech. The University of California doesn't consider SAT scores when it decides who to admit, so it isn't here either.",
      ],
      [
        "Where do the numbers come from?",
        "The U.S. Department of Education's College Scorecard. We read them on November 28, 2026.",
      ],
    ],
  },
  states: "What a score is worth in",
  abroad: "Are you outside the U.S.? Check your score in your own country",
  sourceLink: ["See College Scorecard", "https://collegescorecard.ed.gov"],
  test: {
    headline: "Don't have a score yet?",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
  },
  button: "Take a free practice test",
} as const;
