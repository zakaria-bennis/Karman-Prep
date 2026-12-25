// South Carolina: its facts and every word on its page (/sat-scores/south-carolina). Research, with each source:
// docs/search/states/south-carolina.md. What it pays and to whom: carolina-awards.ts. New each year: the Palmetto
// Fellows dates (the state posts them in the fall), the universities' classes, and the class year.
import {
  LIFE_SCORE,
  MAJOR_EXTRA,
  nextOf,
  PALMETTO_ANY_RANK,
  PALMETTO_SCORE,
  totalOf,
  awardOf,
  type AwardName,
  type Gpa,
  type Rank,
  type Student,
} from "./carolina-awards";
import type { StateFacts } from "./types";

const CHE = "https://che.sc.gov/sites/che/files/Documents";
const USC =
  "https://sc.edu/about/offices_and_divisions/undergraduate_admissions/requirements/for_freshmen/index.php";

export const CAROLINA: StateFacts = {
  slug: "south-carolina",
  name: "South Carolina",
  checked: "December 25, 2026",
  sources: [
    [
      "Palmetto Fellows rules",
      `${CHE}/Students%2C%20Families%2C%20Military/Scholarships/5405_Palmetto%20Fellows%20Regulation_May%202026.pdf`,
    ],
    ["Palmetto Fellows dates", `${CHE}/Counselors%20Page/PFS%202026-27_Application_Timeline.pdf`],
    [
      "LIFE rules",
      `${CHE}/Students%2C%20Families%2C%20Military/Scholarships/5321_LIFE%20Scholarship%20Program%202025_KH.pdf`,
    ],
  ],
};

/** A university, and the groups of its students it gives a range for: the middle half of each. */
export type School = {
  name: string;
  logo?: string;
  shape?: number;
  url: string;
  groups: readonly { who: string; from: number; to: number }[];
};
export const SCHOOLS: readonly School[] = [
  {
    name: "University of South Carolina",
    logo: "southcarolina",
    shape: 5.17,
    url: USC,
    groups: [
      { who: "Honors College, admitted", from: 1410, to: 1500 },
      { who: "Capstone Scholars, admitted", from: 1260, to: 1410 },
      { who: "South Carolina residents, admitted", from: 1170, to: 1340 },
    ],
  },
  {
    name: "Clemson University",
    logo: "clemson",
    shape: 3.8,
    url: "https://www.clemson.edu/admissions/undergraduate-admissions/discover/statistics.html",
    groups: [{ who: "2026 first-year profile", from: 1250, to: 1390 }],
  },
  {
    name: "College of Charleston",
    url: "https://charleston.edu/institutional-research/files/documents/common-data/freshmen-admission.pdf",
    groups: [{ who: "First-year students in fall 2026 who sent a score", from: 1170, to: 1320 }],
  },
];

export const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
export const AWARD_NAME: Readonly<Record<AwardName, string>> = {
  palmetto: "Palmetto Fellows",
  life: "LIFE",
  hope: "HOPE",
};
const LIFE_PAYS = dollars(totalOf("life", false));
const PALMETTO_PAYS = dollars(totalOf("palmetto", false));

/** The score box: what the number alone does, before grades and rank come in. */
export function scoreSays(score: number): string {
  if (score < LIFE_SCORE)
    return `You're ${LIFE_SCORE - score} points from ${LIFE_SCORE}, the score for LIFE. With a 3.0 GPA, it pays up to ${LIFE_PAYS} over four years.`;
  if (score < PALMETTO_SCORE)
    return `${score} meets the score for LIFE. With a 3.0 GPA, it pays up to ${LIFE_PAYS} over four years. ${PALMETTO_SCORE - score} more points reach ${PALMETTO_SCORE}, the first score for Palmetto Fellows.`;
  if (score < PALMETTO_ANY_RANK)
    return `${score} opens Palmetto Fellows, up to ${PALMETTO_PAYS} over four years, with a 3.5 GPA in the top 6% of your class. At ${PALMETTO_ANY_RANK}, a 4.0 GPA is enough.`;
  return `${score} meets the highest score the state asks for. With a 4.0 GPA, Palmetto Fellows pays up to ${PALMETTO_PAYS} over four years, whatever your class rank.`;
}
export const nextScore = (score: number) =>
  [LIFE_SCORE, PALMETTO_SCORE, PALMETTO_ANY_RANK].find((s) => s > score) ?? null;

/** Under the four years: the score that pays more, or what else has to change when no score does. */
export function moreSays(student: Student): string {
  const award = awardOf(student);
  const next = nextOf(student);
  if (next)
    return `At ${next.score}, ${next.award === award ? "it's" : `you'd get ${AWARD_NAME[next.award]}:`} up to ${dollars(next.adds)} more.`;
  if (award === "palmetto") return "This is the larger of the state's two SAT scholarships.";
  if (!award)
    return student.score >= LIFE_SCORE
      ? "Your score is there. A 3.0 GPA or the top 30% of your class adds LIFE."
      : "LIFE asks for any two of these: an 1100, a 3.0 GPA, the top 30% of your class.";
  return "Palmetto Fellows asks for a 3.5 GPA and the top 6% of your class at 1200, or a 4.0 GPA at 1400.";
}

export const CAROLINA_PAGE = {
  title: "What an SAT score is worth in South Carolina | Karman Prep",
  description:
    "South Carolina pays up to $29,200 toward college by SAT score, GPA and class rank. See what 1100, 1200 and 1400 are worth, and the last test date that counts in 2027.",
  headline: "What your SAT score is worth in South Carolina",
  lede: "The state helps pay for college with two scholarships that look at your SAT score. The numbers to know are 1100, 1200 and 1400.",
  pays: {
    headline: "What the state pays over four years",
    text: "Set your score, grades and class rank. You get one state scholarship: the largest you qualify for.",
    score: "Your SAT score",
    gpa: "Your GPA",
    gpas: [
      [0, "Under 3.0"],
      [3, "3.0"],
      [3.5, "3.5"],
      [4, "4.0 or more"],
    ] as readonly (readonly [Gpa, string])[],
    rank: "Your class rank",
    ranks: [
      ["top6", "Top 6%"],
      ["top30", "Top 30%"],
      ["other", "Below, or no rank"],
    ] as readonly (readonly [Rank, string])[],
    major: "I plan to major in math, science or education",
    none: "No state scholarship yet",
    total: ["Up to", "over four years"],
    /* HOPE pays for the first year only */
    once: "in your first year",
    years: ["Year 1", "Year 2", "Year 3", "Year 4"],
    extra: `The lighter part is up to ${dollars(MAJOR_EXTRA)} a year for an approved major.`,
    note: "For South Carolina residents at a four-year college in the state. The GPA is the one your school figures on the state's uniform grading scale. The extra for a major starts in year 2, and math and science majors need 14 credits in approved courses by then.",
  },
  asks: {
    headline: "What each one asks for",
    text: "Palmetto Fellows has two ways in. The second leaves class rank out.",
    head: ["", "LIFE", "Palmetto Fellows", "Palmetto Fellows, any rank"],
    rows: [
      ["SAT score", String(LIFE_SCORE), String(PALMETTO_SCORE), String(PALMETTO_ANY_RANK)],
      ["GPA", "3.0", "3.5", "4.0"],
      ["Class rank", "Top 30%", "Top 6%", "Any, or none"],
      ["You need", "Any two of the three", "All three", "The score and the GPA"],
      ["To get it", "Your college decides", "Apply online", "Apply online"],
    ],
  },
  colleges: {
    headline: "Your score at three South Carolina universities",
    text: "The middle half of each group scored inside its range.",
    note: "A range is not a cutoff. Each university reports a different group, so read who it counts.",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "Your best sections count",
        "Both scholarships add your best Reading and Writing score to your best Math score, even when they come from different test days.",
      ],
      [
        "June is the last call",
        "For the class of 2027, the last SAT that counts for Palmetto Fellows is June\u00a05, 2027. Have the score sent straight to the state, code\u00a04313, to arrive by July\u00a015.",
      ],
      [
        "Only one of them finds you",
        "Your college checks you for LIFE on its own. For Palmetto Fellows you apply to the state online, and the class of 2027 has until July\u00a015,\u00a02027.",
      ],
      [
        "The state looks at your score itself",
        "Whatever a college does with SAT scores in its own admissions, the state's scholarships keep their own numbers. Send your score either way.",
      ],
      [
        "1450 is worth more at USC",
        "The University of South Carolina adds $1,000 a year for Palmetto Fellows with an SAT of 1450 or higher.",
      ],
      [
        "Grades are never rounded up",
        "A 3.49 is not a 3.5. To keep either scholarship in college, finish each year with a 3.0 GPA and 30 credits.",
      ],
    ],
  },
  sources:
    "We read every number on the state's and the universities' own pages on December 25, 2026.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** Its share picture: the three scores. */
export const CAROLINA_CARD = {
  note: "What the state pays a resident over four years of college, by SAT score",
  rows: [
    { name: "LIFE", about: `Up to ${LIFE_PAYS}, with a 3.0 GPA`, score: String(LIFE_SCORE) },
    {
      name: "Palmetto Fellows",
      about: `Up to ${PALMETTO_PAYS}, with a 3.5 GPA and the top 6%`,
      score: String(PALMETTO_SCORE),
    },
    {
      name: "Palmetto Fellows",
      about: `Up to ${PALMETTO_PAYS}, with a 4.0 GPA, any rank`,
      score: String(PALMETTO_ANY_RANK),
    },
  ],
};
