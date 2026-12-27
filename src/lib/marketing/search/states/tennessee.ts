// Tennessee: its facts and every word on its page (/sat-scores/tennessee). Research, with each source:
// docs/search/states/tennessee.md. The windows: tennessee-windows.ts. New each year: every last day (they are
// printed each summer for the next fall's class, so in August 2027 the class of 2028's become real and the class
// of 2027 leaves), UT Knoxville's Volunteer Scholarship table (its page says it is reviewed each year), and
// Memphis's, MTSU's and Tennessee Tech's tables.
import { dollars } from "./measure";
import { SCORES, switchedOn, WINDOWS, type Step, type Window } from "./tennessee-windows";
import type { ClassOf, StateFacts } from "./types";

const TEST_POLICY = "https://admissions.utk.edu/apply/first-year/uts-test-score-policy";
const [ADMISSION, MTSU, VOLUNTEER, TECH, MEMPHIS, ETSU, HOPE, MERIT] = WINDOWS;

export const TENNESSEE: StateFacts = {
  slug: "tennessee",
  name: "Tennessee",
  checked: "December 27, 2026",
  sources: [
    ["The state's HOPE Scholarship", HOPE.url],
    ["The state's merit scholarship", MERIT.url],
    ["UT Knoxville's test score policy", TEST_POLICY],
    ["UT Knoxville's guaranteed admission", ADMISSION.url],
    ["UT Knoxville's Volunteer Scholarship", VOLUNTEER.url],
    ["Memphis's scholarships", MEMPHIS.url],
    ["Middle Tennessee's scholarship guide", MTSU.url],
    ["Tennessee Tech's scholarships", TECH.url],
    ["East Tennessee State's scholarships", ETSU.url],
    [
      "The test every junior takes",
      "https://www.tn.gov/education/districts/lea-operations/assessment/act-sat.html",
    ],
  ],
};

/** What a step pays, as the end of a sentence: "$3,000 a year", "guaranteed admission". */
export function paysSays(w: Window, [, pays]: Step): string {
  if (!pays) return "guaranteed admission";
  const lead = w.money === "upTo" ? "up to " : w.money === "atLeast" ? "at least " : "";
  return `${lead}${dollars(pays)} a year${w.over ? ` on top of ${w.over}` : ""}`;
}
const first = (score: number) => WINDOWS.find((w) => w.steps.some(([needs]) => needs === score))!;
/** The score box: how many of the page's awards the number has switched on, and the next score that adds one. */
export function scoreSays(score: number): string {
  const on = switchedOn(score);
  const next = nextScore(score);
  const got = on
    ? `${score} switches on ${on} of the ${WINDOWS.length} awards on this page.`
    : `${score} is under the first score on this page.`;
  if (!next) return got;
  const w = first(next);
  const step = w.steps.find(([needs]) => needs === next)!;
  const what = step[1]
    ? `${w.by === "The state" ? "the state's" : `${w.by}'s`} ${w.name} pays ${paysSays(w, step)}`
    : `${w.by}'s guaranteed admission starts`;
  return `${got} ${next - score} more points reach ${next}, where ${what}.`;
}
export const nextScore = (score: number) => SCORES.find((s) => s > score) ?? null;

const CLASSES: readonly (readonly [ClassOf, string])[] = [
  [2027, "2027"],
  [2028, "2028"],
];

export const TENNESSEE_PAGE = {
  title: "What an SAT score is worth in Tennessee | Karman Prep",
  description:
    "Set your SAT score and see what it switches on in Tennessee, and the last day a better score counts for HOPE, UT Knoxville, Memphis, MTSU, Tennessee Tech and ETSU.",
  headline: "What your SAT score can still earn in Tennessee",
  lede: "Tennessee has every public school junior take the ACT or the SAT, so you already have a score, or soon will. A better one pays more, but each award stops counting new scores on its own day: UT Knoxville after December of senior year, the state's HOPE Scholarship on your first day of college.",
  windows: {
    headline: "How long a better score still counts",
    text: "Each line is one award, drawn across senior year for as long as it takes new scores. Set your score: the lit ones are yours, and the others say how many points are left and how long you have.",
    score: "Your SAT score",
    year: "I graduate in",
    years: CLASSES,
    months: ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"],
    axis: "Senior year",
    today: "Today",
    junior: "Today: junior year",
    count: ["of", "are on"],
    asks: "Asks",
    on: "On",
    togo: "points to go for",
    more: "more points pay",
    until: "Until",
    shut: {
      on: "New scores stopped counting on",
      off: "It stopped counting new scores on",
      lead: "Closed for the class of 2027.",
    },
    next: ["Next:", "more points switch on", "A new score counts there until"],
    none: {
      top: "Your score has reached the top of every award here that still takes new scores.",
      shut: "Every award your score has not reached has stopped taking new scores, or is at its top.",
    },
    best: {
      adds: "Adds your best sections from different test days",
      one: "Takes no ACT superscore, and does not say for the SAT",
      unsaid: "Does not say if it adds sections from different days",
    },
    printed: {
      2027: "These are the days each page prints for students who start college in fall 2027. Each award asks for more than a score: an application sent on time, and the GPA beside it.",
      2028: "No university has printed its days for the class of 2028 yet. These are the class of 2027's, a year on: plan on the same months, and check each page in August. Each award asks for more than a score: an application sent on time, and the GPA beside it.",
    },
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "Know where a superscore counts",
        "UT Knoxville adds your best Reading and Writing score and your best Math score from different SAT days, and Memphis says it considers superscores. The state says it does not accept an ACT superscore for HOPE or its merit scholarship, and Tennessee Tech says the same for its scholarships. Neither says anything about adding SAT sections. So plan to reach the state's 1060 or 1330 in one sitting, or ask the state first.",
      ],
      [
        "HOPE has two ways in, and the score is one",
        "The state asks for an SAT of 1060 or a 3.0 GPA. One of the two is enough, so with a GPA under 3.0 the score alone gets you in. HOPE pays up to $2,250 a semester in your first two years and up to $2,850 in your last two at a four-year university, and up to $1,600 a semester at a two-year college. The state's deadline to apply for fall is September 1.",
      ],
      [
        "The merit scholarship needs both",
        "The General Assembly Merit Scholarship asks for a 3.75 GPA and an SAT of 1330. It adds up to $500 a semester to HOPE. If you lose HOPE for grades and win it back, UT Knoxville's page says this part does not come back.",
      ],
      [
        "At UT Knoxville, the awards add up",
        "With a 3.8 UT Core GPA, the Volunteer Scholarship pays $3,000 a year from 1300, $5,000 from 1360 and $9,000 from 1490. UT prints what each row comes to over four years with HOPE, as an average maximum: $32,400, $40,400 and $56,400. These are its 2026\u201327 amounts, and it reviews them each year. Apply by January 5 of senior year.",
      ],
      [
        "UT Knoxville's sure yes takes three numbers",
        "Tennessee students are guaranteed admission with an SAT of 1160, at least 510 in Math and 500 in Reading and Writing, and either a 4.0 UT Core GPA after junior year or a place in the top 10% of a class of 15 or more. Apply by November 1 and send everything by November 15. It guarantees a place at UT, not your major.",
      ],
      [
        "Ask which test your school gives",
        "Each district chooses the ACT or the SAT for its juniors, and a district can give the SAT on a school day at no cost to you. HOPE takes a score from a national or a state test date. Ask your counselor which test your school gives, and when.",
      ],
    ],
  },
  sources:
    "The numbers come from the state's and the universities' own pages, checked on December 27, 2026.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** Its share picture: three of the scores, and what each one switches on. */
const starts = (w: Window) => String(w.steps[0][0]);
export const TENNESSEE_CARD = {
  note: "The SAT score that switches each one on",
  rows: [
    {
      name: "HOPE Scholarship",
      about: "From the state, at 1060 or a 3.0 GPA",
      score: starts(HOPE),
    },
    {
      name: "UT Knoxville",
      about: "Guaranteed admission, with a 4.0 or top 10%",
      score: starts(ADMISSION),
    },
    {
      name: "UT Knoxville",
      about: "Volunteer Scholarship, with a 3.8",
      score: starts(VOLUNTEER),
    },
  ],
};
