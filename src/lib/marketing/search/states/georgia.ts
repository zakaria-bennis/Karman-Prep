// Georgia: its facts and every word on its page (/sat-scores/georgia). Research, with each source:
// docs/search/states/georgia.md. The Freshman Index: georgia-index.ts. New each year: the University System's
// requirements (July), UGA's and Georgia College's admitted ranges (spring), and what Zell Miller pays (summer).
import type { Admits, StateFacts } from "./types";

const ZELL =
  "https://www.gafutures.org/hope-state-aid-programs/hope-zell-miller-scholarships/zell-miller-scholarship";
const UGA = "https://admissions.uga.edu/apply/first-year-applicants/admissions-stats/";

export const GEORGIA: StateFacts & { colleges: readonly Admits[] } = {
  slug: "georgia",
  name: "Georgia",
  checked: "December 25, 2026",
  /** The ones that print no minimum. Highest range first. */
  colleges: [
    { name: "UGA's Honors College", from: 1510, to: 1550, url: UGA },
    {
      name: "Georgia Institute of Technology",
      logo: "gatech",
      shape: 4.444,
      from: 1370,
      to: 1530,
      url: "https://irp.gatech.edu/sites/default/files/CDS/CDS_2025-2026_FINAL_R4_03JUN2026.pdf",
    },
    {
      name: "University of Georgia",
      logo: "uga",
      shape: 1.543,
      from: 1360,
      to: 1500,
      url: UGA,
    },
    {
      name: "Georgia College & State University",
      from: 1110,
      to: 1270,
      url: "https://www.gcsu.edu/admissions/satact-test-information",
    },
  ],
  sources: [
    [
      "The Freshman Index and its minimums",
      "https://www.usg.edu/student-affairs/prospective-students/freshman-index-requirements/",
    ],
    ["Zell Miller requirements", `${ZELL}/initial-academic-eligibility/`],
    [
      "Zell Miller rules",
      "https://gsfc.georgia.gov/document/document/2027-zell-miller-scholarship-0/download",
    ],
    ["What each scholarship pays", "https://apps.gsfc.org/SecureNextGen/dsp_award_amounts.cfm"],
    ["UGA's admitted students", UGA],
    ["Georgia Tech's test policy", "https://admission.gatech.edu/first-year/standardized-tests"],
  ],
};

/** The score the state's Zell Miller Scholarship asks for. */
export const ZELL_SCORE = 1200;
const [HONORS, , ATHENS] = GEORGIA.colleges;

/** The score box: what the number alone does. */
export function scoreSays(score: number): string {
  if (score < ZELL_SCORE)
    return `You're ${ZELL_SCORE - score} points from ${ZELL_SCORE}, the score for the state's Zell Miller Scholarship. It also asks for a 3.7 GPA.`;
  const zell = `${score} meets the score for the state's Zell Miller Scholarship.`;
  if (score < ATHENS.from)
    return `${zell} ${ATHENS.from - score} more points reach ${ATHENS.from}, where the middle half of UGA's admitted students starts.`;
  if (score < HONORS.from)
    return `${zell} It's also at or above ${ATHENS.from}, where the middle half of UGA's admitted students starts.`;
  return `${zell} It's also at or above ${HONORS.from}, where the middle half of UGA's Honors College admits starts.`;
}
export const nextScore = (score: number) =>
  [ZELL_SCORE, ATHENS.from, HONORS.from].find((s) => s > score) ?? null;

export const GEORGIA_PAGE = {
  title: "What an SAT score is worth in Georgia | Karman Prep",
  description:
    "Georgia turns your GPA and SAT score into one number, the Freshman Index. See yours, the score you need with your GPA at four universities, and the ranges at UGA and Georgia Tech.",
  headline: "What your SAT score is worth in Georgia",
  lede: "Georgia's public universities turn your GPA and your SAT score into one number, the Freshman Index. 100 more points on the SAT raise it as much as 0.2 on your GPA.",
  index: {
    headline: "Your Freshman Index",
    text: "Set your score and your GPA. The marks on the bar are the lowest index each university takes.",
    score: "Your SAT score",
    gpa: "Your GPA",
    total: "Your Freshman Index",
    grades: "From your GPA",
    sat: "From your SAT score",
    note: "For students who start between fall 2027 and summer 2028. Use your GPA in the 17 courses Georgia's universities require: English, math, science, social science, and a language or computer science.",
  },
  asks: {
    headline: "The score you need with your GPA",
    text: "Four universities ask every applicant for a test score and print the lowest one they take.",
    there: "You have the score",
    togo: "points to go",
    under: "Asks for a GPA of",
    note: "A minimum isn't an offer of admission. Georgia Southern's is for Statesboro and Armstrong, and Georgia State's is for Atlanta.",
  },
  colleges: {
    headline: "Your score at UGA, Georgia Tech and Georgia College",
    text: "They ask every applicant for a test score too, and print no minimum. Half of each group scored inside its range.",
    you: "Your score",
    score: "Your SAT score",
    note: "Georgia Tech's range is for students who enrolled in fall 2025. The others are for students admitted for fall 2026.",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "1200 and a 3.7 earn Zell Miller",
        "The Zell Miller Scholarship pays the standard tuition at a Georgia public university, for up to 15 credit hours a semester. At Georgia Tech, that's $5,309 a semester in 2026\u201327. It doesn't pay fees, housing or books.",
      ],
      [
        "Reach 1200 in one test",
        "For Zell Miller, both sections have to come from the same national SAT. Your best sections from two test days don't add up.",
      ],
      [
        "Get there before you graduate",
        "The state only counts a test you take by high school graduation. If you miss Zell Miller then, you can't earn it in college.",
      ],
      [
        "Georgia Tech keeps your best sections",
        "Georgia Tech and Georgia College take your highest Reading and Writing score and your highest Math score, even from different test days.",
      ],
      [
        "Ask before you count on a school-day SAT",
        "The Zell Miller rules ask for a national SAT, and don't say whether one taken in class counts. Ask your counselor, or take one on a national test date.",
      ],
      [
        "Keep it once you have it",
        "Zell Miller asks for a 3.3 GPA in college. If you fall under it but stay at a 3.0 or above, you can get the state's HOPE Scholarship instead, which pays a little less.",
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
export const GEORGIA_CARD = {
  note: "What a Georgia student's SAT score reaches",
  rows: [
    {
      name: "Zell Miller Scholarship",
      about: "Standard tuition, with a 3.7 GPA",
      score: String(ZELL_SCORE),
    },
    {
      name: "University of Georgia",
      about: "Where the middle half of admitted students starts",
      score: String(ATHENS.from),
    },
    {
      name: "UGA's Honors College",
      about: "Where the middle half of its admits starts",
      score: String(HONORS.from),
    },
  ],
};
