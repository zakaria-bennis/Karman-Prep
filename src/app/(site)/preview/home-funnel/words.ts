// Every new word on the proposed home page (page.tsx beside this file). Nothing here is on the live site:
// the founder approves each line first, and if the page goes live they move into site-copy.ts. Everything
// else the page says is his approved copy, read from site-copy.ts. Prices, points and days are filled in
// from offer.ts, never typed here.
import {
  GUARANTEE as G,
  INTAKE_NOTE,
  MARCH_PROGRAM as MP,
  PRIVATE_PACKAGES,
  PRO_DEFAULT_TERM,
  PRO_GUARANTEE as PG,
  PRO_PLAN as PRO,
  PRO_TERMS,
} from "@/lib/marketing/offer";
import { numberWord as word } from "@/lib/marketing/site-copy";

const [P10, P20] = PRIVATE_PACKAGES;
const proMonths = PRO_TERMS.find((t) => t.term === PRO_DEFAULT_TERM)?.months ?? 3;

/** The question a visitor answers on the page. Made up for this page; it is not from the question bank. */
export const TRY = {
  headline: "Try one. See where your answer goes.",
  skill: "Percentages",
  question:
    "A store raises the price of a jacket by 20%. A month later, it lowers the new price by 20%. How does the final price compare with the original price?",
  choices: [
    { letter: "A", text: "It is the same." },
    { letter: "B", text: "It is 4% lower." },
    { letter: "C", text: "It is 4% higher." },
    { letter: "D", text: "It is 20% lower." },
  ],
  answer: "B",
  /** The bars in the explanation: what each is, and the price it stands at. */
  bars: [
    { name: "Original", price: 100 },
    { name: "Up 20%", price: 120 },
    { name: "Down 20%", price: 96 },
  ],
  right: "Right. It ends 4% lower.",
  wrong: "Not quite. It ends 4% lower.",
  steps: [
    "Say the jacket costs $100.",
    "Up 20% makes it $120.",
    "Now it is 20% of $120 that comes off: $24. That leaves $96.",
    "$96 is 4% less than $100.",
  ],
  /** Why each wrong answer is wrong. A is the trap, so a right answer reads that one too. */
  why: {
    A: "The second 20% comes off a higher price, so it takes away more than the first one added.",
    C: "The price ends under $100, not over it.",
    D: "20% lower would be $80. The price went up first, so it ends at $96.",
  } as Record<string, string>,
  whyLabel: "Why not {letter}",
  explanation: "Explanation",
  toExplanation: "See why",
  toQuestion: "Question",
  /** Where the answer goes: said plainly before one is given, then about the visitor's own. */
  daily: {
    title: "The Daily 10",
    before: "Ten questions a day. Weak skills come first.",
    wrong: "Percentages comes back tomorrow.",
    right: "Two more right in a row moves it up a level.",
  },
  tutor: {
    title: "The tutor",
    before: "Sees every answer before the next session.",
    wrong: "Sees that you picked {letter} before the next session.",
    right: "Sees that you got it before the next session.",
  },
  parent: {
    title: "The parent",
    before: "Gets a report every day.",
    after: "Reads this in today's report.",
    none: "Not started",
    score: "{right} of 1 right",
  },
  /** Which plans have the tutor and the report. */
  with: `Tutors come with the Cohort and private tutoring. The daily report comes with those and ${PRO.name}.`,
};
export type TryWords = typeof TRY;

const HIT = [
  "They hit the target.",
  "The score goes up {gain} or more: promise kept. You owe us a high five. We'll settle for a nice review.",
] as const;

/** The price section. Its headline, sentence, stamp and link are the live guarantee section's own. */
export const DEAL = {
  plans: "Plans",
  /** What each plan is, in a few words. */
  what: {
    pro: "Self-study",
    cohort: `Live classes of ${word(MP.paidSeats)}`,
    "private-10": `${P10.hours} one-on-one sessions`,
    "private-20": `${P20.hours} one-on-one sessions`,
  },
  /** After the cohort's own line, while one is open. */
  starts: "from {start}",
  /** After Pro's price. */
  proUnit: `for ${proMonths} months`,
  points: "points",
  /** Beside the starting score when the promise is only that it rises. */
  higher: "higher",
  /** The stamp for that promise: no money comes back for it, so it says what does. */
  stampRises: "Up",
  stampRisesRing: `or ${G.highStartProMonths} months free`,
  /** In a row's place for the points. */
  rises: "Higher",
  none: "No promise",
  more: "What {plan} includes",
  /** The way to the prices, when they are not in the list. */
  toPrices: "Plans and prices",
  /** The slider, read aloud. */
  sliderSay: "{start}. {plan} promises {goal}.",
  /** The live section's three outcomes, with this family's own numbers in them. */
  points3: [
    HIT,
    [
      "They got at least halfway.",
      "The score goes up {half} to {last}. {halfPrice} comes back. Our tutors still get to eat.",
    ],
    [
      "They got less than halfway.",
      "The score goes up less than {half}. All {price} comes back. Our tutors eat instant noodles and think about what they did.",
    ],
  ],
  /** The same, with no price in it: the live section's own words for the money. */
  plain3: [
    HIT,
    [
      "They got at least halfway.",
      "The score goes up {half} to {last}. Half your money comes back. Our tutors still get to eat.",
    ],
    [
      "They got less than halfway.",
      "The score goes up less than {half}. All of your money comes back. Our tutors eat instant noodles and think about what they did.",
    ],
  ],
  pro3: [
    HIT,
    [
      "They missed it.",
      `Your ${PRO.name} payments for those ${PG.windowDays} days come back, or your student gets ${word(PG.freeProMonths)} more months free. You choose.`,
    ],
    [
      "What it takes.",
      `The Daily 10 on ${PG.dailyTenDays} of ${PG.windowDays} days, and ${word(PG.fullExams)} full-length exams. The portal counts both.`,
    ],
  ],
  rises3: [
    ["It goes up.", `From ${G.noGuaranteeFrom}, we promise the score rises. It did: promise kept.`],
    ["It doesn't.", `Your student gets ${word(G.highStartProMonths)} months of ${PRO.name} free.`],
    ["Should you even buy?", INTAKE_NOTE],
  ],
  /** The ring in Pro's third outcome: the days asked for, out of the days there are. */
  days: { done: PG.dailyTenDays, of: PG.windowDays },
} as const;
export type DealWords = typeof DEAL;

/** The link under the questions. */
export const ASK = { all: "All questions and answers" } as const;
