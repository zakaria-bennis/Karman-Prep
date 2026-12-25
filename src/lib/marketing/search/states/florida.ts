// Florida: its facts and every word on its page (/sat-scores/florida). Research, with each source:
// docs/search/states/florida.md. New each year: the Bright Futures scores (the state posts them every August),
// the universities' admitted classes (July to September), and the class years.
import type { PaysByScore } from "./types";

const CHART_URL = "https://www.floridastudentfinancialaidsg.org/pdf/fas-fms.pdf";
const HANDBOOK = "https://www.floridastudentfinancialaidsg.org/pdf/bfhandbookchapter1.pdf";
const AWARDS = "https://www.floridastudentfinancialaidsg.org/pdf/bfhandbookchapter2.pdf";

export const FLORIDA: PaysByScore = {
  slug: "florida",
  name: "Florida",
  checked: "December 25, 2026",
  awards: [
    {
      name: "Medallion Scholars",
      needs: { 2027: 1190, 2028: 1200 },
      pays: "75% of tuition at a public university in Florida",
      share: "75%",
    },
    {
      name: "Academic Scholars",
      needs: { 2027: 1330, 2028: 1350 },
      pays: "100% of tuition at a public university in Florida",
      share: "100%",
    },
  ],
  colleges: [
    {
      name: "University of Florida",
      logo: "florida",
      shape: 5.27,
      from: 1420,
      to: 1520,
      url: "https://admissions.ufl.edu/apply/freshman/our-decision-process",
    },
    {
      name: "Florida State University",
      logo: "fsu",
      shape: 6.73,
      from: 1380,
      to: 1480,
      url: "https://admissions.fsu.edu/first-year/wwlf",
    },
    {
      name: "University of Central Florida",
      from: 1310,
      to: 1420,
      url: "https://www.ucf.edu/admissions/undergraduate/freshman/",
    },
    {
      name: "University of South Florida",
      logo: "usf",
      shape: 6.15,
      from: 1290,
      to: 1420,
      url: "https://www.usf.edu/admissions/freshmen/admission-information/academic-requirements.aspx",
    },
    {
      name: "Florida International University",
      logo: "fiu",
      shape: 5.55,
      from: 1250,
      to: 1380,
      url: "https://admissions.fiu.edu/admission-standards/freshman-pathways/index.html",
    },
    {
      name: "University of North Florida",
      from: 1090,
      to: 1280,
      url: "https://www.unf.edu/admissions/freshman.html",
    },
    {
      name: "Florida Atlantic University",
      logo: "fau",
      shape: 2.34,
      from: 1090,
      to: 1270,
      url: "https://www.fau.edu/admissions/freshmen/how-to-apply/admissions-requirements/",
    },
  ],
  sources: [
    ["Bright Futures scores", CHART_URL],
    ["Bright Futures handbook", HANDBOOK],
    ["What each award pays", AWARDS],
  ],
};

export const FLORIDA_PAGE = {
  title: "What an SAT score is worth in Florida | Karman Prep",
  description:
    "Florida pays college tuition by SAT score. See the Bright Futures scores for the classes of 2027 and 2028, and the scores at seven Florida universities.",
  headline: "What your SAT score is worth in Florida",
  lede: "Florida's Bright Futures scholarships pay college tuition by SAT score. For the class of 2028, both scores go up.",
  classOf: "I graduate in",
  money: {
    headline: "Two scores, two scholarships",
    text: "Both also ask for a weighted GPA and for volunteer or paid work hours.",
    head: ["", "Medallion Scholars", "Academic Scholars"],
    rows: [
      ["Pays at a public university", "75% of tuition and fees", "100% of tuition and fees"],
      ["SAT, class of 2027", "1190", "1330"],
      ["SAT, class of 2028", "1200", "1350"],
      ["Weighted GPA", "3.0", "3.5"],
      ["Hours by graduation", "75 volunteer or 100 paid", "100 volunteer or 100 paid"],
    ],
    /* 30 credits at UF's own rates: $214.54 and $160.90 a credit */
    example:
      "At the University of Florida, 30 credits come to about $4,800 with Medallion Scholars and about $6,400 with Academic Scholars, at the rates the university lists.",
    exampleLink: [
      "See the rates",
      "https://www.sfa.ufl.edu/types-of-aid/florida-bright-futures/florida-bright-futures-program-details/",
    ],
  },
  colleges: {
    headline: "Your score at Florida's universities",
    text: "Half of the students each university admitted for 2026 scored inside its range.",
    you: "Your score",
    score: "Your SAT score",
    reached: (n: number, of: number, score: number) =>
      n === 0
        ? `${score} is below the range at all ${of}.`
        : `${score} reaches the range at ${n === of ? `all ${of}` : `${n} of ${of}`}.`,
    note: "A range is not a cutoff. Florida's public universities ask first-year applicants for an SAT, ACT or CLT score.",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "Your best sections count",
        "Florida adds your best Reading and Writing score to your best Math score, even when they come from different test days.",
      ],
      [
        "You can test after graduation",
        "The state counts any SAT you take through August 31 of the year you graduate. The summer after senior year is still a chance to reach the next award.",
      ],
      [
        "There's no limit on tries",
        "You can take the SAT as many times as you want, and only your best scores count.",
      ],
      [
        "A job can count",
        "100 hours of paid work can take the place of volunteer hours, for either scholarship.",
      ],
      [
        "Medallion can pay for everything too",
        "At a Florida College System school, it covers 100% of tuition and fees for an associate degree.",
      ],
      [
        "You have to apply",
        "For the class of 2027, the Florida Financial Aid Application is open until August 31, 2027. Without it, there's no award, whatever your score.",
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

/** Its share picture: the two scholarships' scores for the next class to graduate, and the hardest of its
 *  universities to get into. */
const [TOP] = FLORIDA.colleges;
export const FLORIDA_CARD = {
  note: `Scholarship scores for the class of 2027, and the middle half of the students admitted to the ${TOP.name} for 2026`,
  rows: [
    ...FLORIDA.awards.map((a) => ({
      name: a.name,
      about: `Pays ${a.share} of tuition`,
      score: String(a.needs[2027]),
    })),
    { name: TOP.name, about: "Admitted students", score: `${TOP.from}–${TOP.to}` },
  ],
};
