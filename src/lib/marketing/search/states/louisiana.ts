// Louisiana: its facts and every word on its page (/sat-scores/louisiana). Research, with each source:
// docs/search/states/louisiana.md. The awards and the money: louisiana-tops.ts. New each year: the last test day
// that pays in full (it is the ACT's April date), the amounts (summer), and the universities' own tables (fall).
import { termsOf, TOPS, type Gpa, type School, type When } from "./louisiana-tops";
import { dollars } from "./measure";
import type { StateFacts } from "./types";

const LOSFA = "https://losfa.laregents.edu";
export const LOUISIANA: StateFacts = {
  slug: "louisiana",
  name: "Louisiana",
  checked: "December 25, 2026",
  sources: [
    ["TOPS scores and test days", `${LOSFA}/going-to-college/act-sat-clt-information/`],
    ["TOPS questions and answers", `${LOSFA}/wp-content/uploads/2026/07/ACT-and-SAT-questions.pdf`],
    [
      "TOPS Excellence",
      `${LOSFA}/students-parents/scholarships-grants/tops/the-tops-excellence-award/`,
    ],
    ["TOPS at LSU", "https://www.lsu.edu/financialaid/scholarships/tops.php"],
    [
      "TOPS at UL Lafayette",
      "https://louisiana.edu/documents/2026-2027-estimated-semester-costs-worksheet-4-payments",
    ],
    [
      "TOPS at Louisiana Tech",
      "https://www.latech.edu/student-life/financial-aid/remaining-eligible/tops-eligibility.php",
    ],
    ["LSU's admissions", "https://www.lsu.edu/admissions/apply/freshman.php"],
  ],
};

/** The score box: the award the number alone meets, and the next one. */
export function scoreSays(score: number): string {
  const at = TOPS.findLastIndex((t) => score >= t.sat);
  const next = TOPS[at + 1];
  if (at < 0)
    return `You're ${next.sat - score} points from ${next.sat}, the score for TOPS Opportunity, which pays toward your tuition. It also asks for a ${next.gpa.toFixed(1)} GPA.`;
  const { name, gpa } = TOPS[at];
  const got = `${score} meets the score for ${name}, which also asks for a ${gpa} GPA.`;
  return next
    ? `${got} ${next.sat - score} more points reach ${next.sat}, for ${next.name}.`
    : `${got} It's the highest TOPS award.`;
}
export const nextScore = (score: number) => TOPS.find((t) => t.sat > score)?.sat ?? null;

const full = (at: number, when: When) => dollars(termsOf(at, "lsu", when).total);

export const LOUISIANA_PAGE = {
  title: "What an SAT score is worth in Louisiana | Karman Prep",
  description:
    "Your SAT score sets your TOPS award. See what 1030, 1130, 1260 and 1390 pay over four years at LSU, UL Lafayette and Louisiana Tech, and what a score from May or June costs.",
  headline: "What your SAT score is worth in Louisiana",
  lede: "TOPS, the state's scholarship, pays you by your score and your GPA. It pays for eight semesters if the score comes by April of your senior year, and for seven if it comes in May or June.",
  pays: {
    headline: "Your TOPS award, semester by semester",
    text: "Each pelican is one payment. Set your score, your grades, and when the score comes in.",
    score: "Your SAT score",
    gpa: "Your GPA in the TOPS core courses",
    gpas: [
      [2.5, "2.5 to 3.24"],
      [3.25, "3.25 to 3.49"],
      [3.5, "3.5+"],
    ] as readonly (readonly [Gpa, string])[],
    when: "When you earn the score",
    whens: [
      ["april", "By April"],
      ["june", "In May or June"],
    ] as readonly (readonly [When, string])[],
    school: "Where you want to go",
    schools: [
      ["lsu", "LSU"],
      ["lafayette", "UL Lafayette"],
      ["tech", "Louisiana Tech"],
    ] as readonly (readonly [School, string])[],
    none: "No TOPS award yet",
    over: "over four years",
    semester: "a semester",
    quarter: "a quarter",
    years: ["First year", "Second year", "Third year", "Fourth year"],
    lostSemester: "The outlined one is the semester you lose with a score from May or June.",
    lostQuarters: "The outlined ones are the two quarters you lose with a score from May or June.",
    top: "That's the most TOPS pays.",
    note: "Amounts are the newest each university prints, for students from Louisiana. TOPS Tech, for two-year programs, starts at 920.",
  },
  late: {
    headline: "At LSU, a later score pays less",
    text: `If you score higher in May or June, the state has to give you the higher award, with one semester less. Honors from a June score pays ${full(2, "june")} at LSU. Opportunity from a March score pays ${full(0, "april")}.`,
    april: "Score by April",
    june: "Score in May or June",
    note: "Excellence is the exception: even with a semester less, it pays more than any other award.",
  },
  own: {
    headline: "What three universities add for your score",
    text: "They have scholarships of their own, set by score. These are the totals over four years with a 3.0 GPA.",
    score: "Your SAT score",
    over: "over four years",
    housing: "over four years, housing included",
    from: "Starts at",
    more: "more points",
    reach: "for",
    top: "The most it gives by score",
    note: "Louisiana Tech gives $500 more a year with a 3.75 GPA. UL Lafayette from 1450 and LSU New Orleans from 1420 also have larger awards, given by interview. LSU New Orleans was the University of New Orleans until 2026. Ask each one how its award adds to TOPS.",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "Have your score by March",
        "TOPS counts scores up to the ACT's April test day, which is April 10 for the class of 2027. The last national SAT before it is in March.",
      ],
      [
        "Reach the number in one test",
        "TOPS takes your best total from a single day. Your best sections from two test days don't add up.",
      ],
      [
        "Send your score to TOPS",
        "Add code 9019 when you sign up for the SAT. Use your name exactly as your school has it, or your award can be delayed.",
      ],
      [
        "LSU keeps your best sections",
        "LSU takes your highest Reading and Writing score and your highest Math score, even from different days. The middle half of its admitted students scored from 1170 to 1350.",
      ],
      [
        "Aim for 1360 for LSU's Honors College",
        "The Ogden Honors College suggests a 1360, with 670 in Reading and Writing, and a 3.5 GPA.",
      ],
      [
        "Keep it once you have it",
        "TOPS asks for 24 credit hours a year. Performance, Honors and Excellence also ask for a 3.0 GPA. Under that, you get what Opportunity pays.",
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
export const LOUISIANA_CARD = {
  note: "What a Louisiana student's SAT score pays at LSU over four years",
  rows: [0, 2, 3].map((at) => ({
    name: TOPS[at].name,
    about: `${full(at, "april")}, with a ${TOPS[at].gpa.toFixed(1)} GPA`,
    score: String(TOPS[at].sat),
  })),
};
