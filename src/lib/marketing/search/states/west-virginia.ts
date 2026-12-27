// West Virginia: its facts and every word on its page (/sat-scores/west-virginia). Research, with each source:
// docs/search/states/west-virginia.md. What a score pays: west-virginia-bill.ts. New each year: the PROMISE dates and
// amount, WVU's tuition and scholarship levels (posted in the fall), and the class year.
import { dollars } from "./measure";
import type { StateFacts } from "./types";
import {
  BILL,
  billOf,
  CLIMB_TOP,
  nextOf,
  PROMISE_PAYS,
  PROMISE_SCORE,
  TOP_SCORE,
  type Gpa,
  type Student,
} from "./west-virginia-bill";

const PROMISE = "https://www.cfwv.com/financial-aid/promise-scholarship";
const CLIMB = "https://hub.wvu.edu/types-of-aid/scholarships/institutional/climb-higher/2728";

/** The board's own paper: the sheets are on pages 18, 22 and 23. */
const RATES =
  "https://wvutoday.wvu.edu/files/d/3cc20bd0-bf20-4031-9f21-5297c21fc0ff/public-agenda-book-bog-regular-meeting-november-13-2026.pdf";

export const WEST_VIRGINIA: StateFacts = {
  slug: "west-virginia",
  name: "West Virginia",
  checked: "December 25, 2026",
  sources: [
    ["PROMISE requirements", `${PROMISE}/how-it-works/`],
    ["PROMISE award", `${PROMISE}/award-information/`],
    ["WVU's scholarships", CLIMB],
    ["WVU's 2027–28 tuition and fees", RATES],
    ["WVU's athletics fee", "https://www.wvu.edu/tuition/mountaineer-athletics-advantage-fee/"],
    [
      "Marshall's scholarships",
      "https://www.marshall.edu/sfa/types-of-aid/merit-based-scholarships/",
    ],
  ],
};

const WVU = { name: "West Virginia University", logo: "wvu", shape: 1.066 };
const MARSHALL = { name: "Marshall University", logo: "marshall", shape: 1.51 };
export type Opens = {
  score: number;
  /** Who opens it: a university, or the state when there is none. */
  what: readonly { at?: typeof WVU; url: string; says: string }[];
};
/** Lowest score first. */
export const OPENS: readonly Opens[] = [
  {
    score: PROMISE_SCORE,
    what: [
      {
        url: `${PROMISE}/how-it-works/`,
        says: `The PROMISE Scholarship, with a 3.0 GPA: up to ${dollars(PROMISE_PAYS)} a year at a West Virginia college.`,
      },
    ],
  },
  {
    score: 1200,
    what: [
      {
        at: WVU,
        url: "https://catalog.wvu.edu/undergraduate/schoolofnursing/bsn/",
        says: "Direct admission to nursing, with a 520 in Math and a 3.6 GPA. Seats are limited.",
      },
    ],
  },
  {
    score: 1230,
    what: [
      {
        at: WVU,
        url: "https://www.honors.wvu.edu/admissions/apply-to-honors-foundations/apply-to-honors-as-an-incoming-freshman",
        says: "An invitation to apply to the Honors College, with a 3.7 GPA.",
      },
      {
        at: MARSHALL,
        url: "https://www.marshall.edu/honors/prospective-students/",
        says: "An invitation to join the Honors College, with a 3.5 GPA.",
      },
    ],
  },
  {
    score: TOP_SCORE,
    what: [
      {
        at: WVU,
        url: CLIMB,
        says: `The top scholarship level, with a 3.8 GPA: ${dollars(CLIMB_TOP)} a year.`,
      },
      {
        at: MARSHALL,
        url: "https://www.marshall.edu/sfa/types-of-aid/merit-based-scholarships/",
        says: "The top scholarship level, with a 3.9 GPA: up to $5,500 a year. Other aid can lower it.",
      },
    ],
  },
];

/** The score box: what the number alone does. */
export function scoreSays(score: number): string {
  if (score < PROMISE_SCORE)
    return `You're ${PROMISE_SCORE - score} points from ${PROMISE_SCORE}, the score for PROMISE. With a 3.0 GPA, it pays up to ${dollars(PROMISE_PAYS)} a year for four years.`;
  if (score < TOP_SCORE)
    return `${score} meets the score for PROMISE. With a 3.0 GPA, it pays up to ${dollars(PROMISE_PAYS)} a year for four years. ${TOP_SCORE - score} more points reach ${TOP_SCORE}, the top scholarship level at WVU.`;
  return `${score} meets the score for PROMISE and for the top scholarship level at WVU. With a 3.8 GPA, the two pay up to ${dollars(PROMISE_PAYS + CLIMB_TOP)} a year.`;
}
export const nextScore = (score: number) =>
  [PROMISE_SCORE, TOP_SCORE].find((s) => s > score) ?? null;

/** Under the bill: the score that pays more, or what else has to change when no score does. */
export function moreSays(student: Student): string {
  const next = nextOf(student);
  if (next) return `At ${next.score}, you'd get ${dollars(next.adds)} more a year.`;
  if (billOf(student).wvu === CLIMB_TOP) return "That's the most the two of them pay.";
  if (student.gpa < 3) return "Both scholarships start at a 3.0 GPA.";
  return `WVU's top level, ${dollars(CLIMB_TOP)} a year, asks for a ${TOP_SCORE} and a 3.8 GPA.`;
}

export const WEST_VIRGINIA_PAGE = {
  title: "What an SAT score is worth in West Virginia | Karman Prep",
  description:
    "A 1080 on the SAT opens West Virginia's PROMISE Scholarship. See what 1080, 1200, 1230 and 1360 are worth at WVU and Marshall, and the dates for the class of 2027.",
  headline: "What your SAT score is worth in West Virginia",
  lede: "A 1080 opens the state's PROMISE Scholarship. In WVU's fall 2025 first-year class, the average SAT score was 1079.",
  pays: {
    headline: "One year at WVU, and who pays for it",
    text: "Set your score and grades. The state's scholarship comes first, and WVU usually adds its own on top.",
    score: "Your SAT score",
    gpa: "Your GPA",
    gpas: [
      [0, "Under 3.0"],
      [3, "3.0"],
      [3.5, "3.5"],
      [3.8, "3.8+"],
    ] as readonly (readonly [Gpa, string])[],
    bill: ["At least", dollars(BILL), "in tuition and fees"],
    state: "PROMISE, from the state",
    wvu: "Climb Higher, from WVU",
    left: "Left for you",
    note: "For West Virginia residents starting at WVU in Morgantown in fall 2027. The bill is the least a student pays: the tuition, fees and athletics fee approved for 2027–28, with the lowest college tuition. Many majors cost more. Housing and food are extra.",
  },
  opens: {
    headline: "What opens at each score",
    text: "Each one asks for good grades as well.",
    there: "You have the score",
    togo: "points to go",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "Apply before you have the score",
        "The PROMISE application and the FAFSA are both due March\u00a01, 2027. The state tells students to apply by then even if their score isn't there yet.",
      ],
      [
        "June is the last call",
        "For the class of 2027, PROMISE takes SAT scores through the June\u00a05, 2027 test. Scores from the February to June tests only reach the state on their own in August, so send yours yourself, with code\u00a03456.",
      ],
      [
        "The state picks your best sections",
        "PROMISE adds your best Reading and Writing score to your best Math score, even from different test days. SAT and ACT scores can't be mixed.",
      ],
      [
        "WVU can pay the rest of your tuition",
        "If your family's adjusted gross income is $65,000 or less, the WVU Guarantee can pay the tuition and fees that other grants and scholarships don't. It doesn't pay the athletics fee, $250 a semester. File the FAFSA by March\u00a01, 2027.",
      ],
      [
        "Juniors take the SAT at school",
        "West Virginia's 11th graders take it in class between April\u00a05 and April\u00a016, 2027. If you're in the class of 2028, walk in ready.",
      ],
      [
        "Keep it once you have it",
        "PROMISE pays for up to eight semesters. Each year in college, finish with a 2.75 GPA and 30 credits.",
      ],
    ],
  },
  sources:
    "The numbers come from the state's and the universities' own pages, checked on December 25, 2026.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** Its share picture: three of the scores. */
export const WEST_VIRGINIA_CARD = {
  note: "What opens for a West Virginia student, by SAT score",
  rows: [
    {
      name: "PROMISE Scholarship",
      about: `Up to ${dollars(PROMISE_PAYS)} a year, with a 3.0 GPA`,
      score: String(PROMISE_SCORE),
    },
    {
      name: "WVU and Marshall honors",
      about: "An invitation, with a 3.7 or a 3.5 GPA",
      score: "1230",
    },
    {
      name: "WVU's top scholarship",
      about: `${dollars(CLIMB_TOP)} a year, with a 3.8 GPA`,
      score: String(TOP_SCORE),
    },
  ],
};
