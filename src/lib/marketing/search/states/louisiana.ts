// Louisiana: its facts and every word on its page (/sat-scores/louisiana). Research, with each source:
// docs/search/states/louisiana.md. The TOPS steps: louisiana-tops.ts. What two universities add: louisiana-adds.ts.
// New each year: LOSFA's score page and its Q&A (they disagree on Excellence: 1390 or 1400), the test dates for the
// senior class (sat-tests.ts; move the class on each August), Louisiana Tech's and UL Lafayette's award tables,
// and LSU's admitted class.
import { dayIn, SAT_TESTS } from "../sat-tests";
import { UL_GPA, type Gpa as AddsGpa } from "./louisiana-adds";
import {
  EXCELLENCE,
  FIRST_GPA,
  stepAt,
  STEPS,
  type Gpa,
  type StepName,
  type When,
} from "./louisiana-tops";
import type { StateFacts } from "./types";

const [TECH, OPPORTUNITY, PERFORMANCE, HONORS, EXCELLENCE_STEP] = STEPS;
const SCORES = "https://losfa.laregents.edu/going-to-college/act-sat-clt-information/";
export const LA_TECH = {
  name: "Louisiana Tech University",
  short: "Louisiana Tech",
  url: "https://www.latech.edu/admissions/scholarships/freshman-scholarships.php",
};
export const UL = {
  name: "University of Louisiana at Lafayette",
  short: "UL Lafayette",
  url: "https://louisiana.edu/scholarship/prospective-students/freshman-scholarships",
};
/** The middle half of the admitted students who sent a score. */
export const LSU = {
  name: "Louisiana State University",
  short: "LSU",
  from: 1170,
  to: 1350,
  url: "https://lsu.edu/admissions/apply/freshman.php",
};

export const LOUISIANA: StateFacts = {
  slug: "louisiana",
  name: "Louisiana",
  checked: "December 27, 2026",
  sources: [
    ["LOSFA's SAT and ACT scores for TOPS", SCORES],
    [
      "LOSFA's questions and answers on test scores",
      "https://losfa.laregents.edu/wp-content/uploads/2026/07/ACT-and-SAT-questions.pdf",
    ],
    ...STEPS.map((s) => [`TOPS ${s.name}`, s.url] as const),
    ["Louisiana Tech's scholarships", LA_TECH.url],
    [
      "Louisiana Tech's admission policy",
      "https://www.latech.edu/administration/policies/p-2306.php",
    ],
    ["UL Lafayette's scholarships", UL.url],
    ["LSU's freshman admission", LSU.url],
    [
      "The state's test calendar",
      "https://doe.louisiana.gov/school-system-leaders/measuring-results/assessment-calendar",
    ],
  ],
};

/** The score box: what the number alone does, before the grades come in. */
export function scoreSays(score: number): string {
  const at = stepAt(score);
  const next = STEPS[at + 1];
  if (at < 0)
    return `You're ${TECH.score - score} points from ${TECH.score}, the score for TOPS Tech. Opportunity, the first award you can use toward a four-year degree, is at ${OPPORTUNITY.score}.`;
  const here = STEPS[at];
  if (!next)
    return `${score} meets the score for every TOPS award. ${here.name}, the highest, also asks for a ${gpaSays(here.gpa)} core GPA.`;
  return `${score} meets the score for TOPS ${here.name}, which also asks for a ${gpaSays(here.gpa)} core GPA. ${next.score - score} more points reach ${next.score}, the score for ${next.name}.`;
}
export const nextScore = (score: number) => STEPS[stepAt(score) + 1]?.score ?? null;
/** "2.5", "3.25" */
export const gpaSays = (gpa: number) => (Number.isInteger(gpa * 10) ? gpa.toFixed(1) : String(gpa));

/** What each award pays, in LOSFA's terms. */
const PAYS: Readonly<Record<StepName, string>> = {
  Tech: "The TOPS award amount, for up to two years of skill or occupational training",
  Opportunity: "The TOPS award amount at your college",
  Performance: "The award amount, and $400 a year",
  Honors: "The award amount, and $800 a year",
  Excellence: "Tuition and fees at a public college, up to $12,000 a year",
};

const CORE_GPAS: readonly (readonly [Gpa, string])[] = [
  [3.5, "3.5 or more"],
  [3.25, "3.25 to 3.49"],
  [2.5, "2.5 to 3.24"],
  [2, "Under 2.5"],
];
const WHENS: readonly (readonly [When, string])[] = [
  ["march", "By the March SAT"],
  ["late", "In May or June"],
];
const GPAS: readonly (readonly [AddsGpa, string])[] = [
  [3.75, "3.75 or more"],
  [3, "3.0 to 3.74"],
  [0, "Under 3.0"],
];

/** The SATs the class of 2027 still has, on College Board's own dates: LOSFA names the month, not the day. */
const LEFT = SAT_TESTS.filter((t) => t.day < "2027-08-01");
const MARCH = LEFT.find((t) => t.day.slice(5, 7) === "03");
/** The one line the page opens with. */
const clock = () =>
  MARCH
    ? `Class of 2027: ${dayIn("en", MARCH.day)} is the last SAT that counts in full for TOPS.`
    : "A score from after the March SAT of senior year costs one semester of TOPS.";
function seniors(): string {
  const [left, march] = [LEFT, MARCH];
  const later = left.filter((t) => t !== march).map((t) => dayIn("en", t.day));
  const full = march
    ? `the ${dayIn("en", march.day)} SAT is the last one that counts in full, and registration for it closes on ${dayIn("en", march.register)}.`
    : "the last SAT that counts in full has been given.";
  const late = later.length
    ? ` A score from ${later.join(" or ")} still counts, and costs one semester.`
    : "";
  return `For the class of 2027, ${full}${late}`;
}

export const LOUISIANA_PAGE = {
  title: "The SAT score for each TOPS award in Louisiana | Karman Prep",
  description:
    "Set your SAT score and core GPA and see which TOPS award you stand on, how many points the next one is, and the last SAT date that keeps every semester.",
  headline: "The TOPS award your SAT score earns in Louisiana",
  lede: "TOPS is the state's scholarship for Louisiana residents. It has five awards, one above the other, and each asks for a test score and a core GPA. The state sets them in ACT scores, and its student aid office prints the SAT score that equals each one.",
  clock: clock(),
  steps: {
    headline: "The step your score stands on",
    text: "Set your score, pick your core GPA, and say when you'll have the score. Each step is one TOPS award.",
    score: "Your SAT score",
    gpa: "Your TOPS core GPA",
    gpas: CORE_GPAS,
    when: "When you'll have this score",
    whens: WHENS,
    seniors: seniors(),
    on: "You stand on",
    tops: "TOPS",
    none: "No TOPS award yet",
    you: "You",
    sat: "SAT",
    core: "core GPA",
    pays: PAYS,
    more: ["more points reach", "at"],
    top: "That is the highest TOPS award.",
    short: ["Your score reaches", "It asks for a", "core GPA."],
    next: ["The next step,", "asks for", "and a", "core GPA."],
    under: `Every TOPS award asks for a ${FIRST_GPA.toFixed(1)} core GPA or more.`,
    ground: `Under ${TECH.score}`,
    togo: "points to go",
    gpaOnly: "Your score is there. Your core GPA isn't.",
    both: "points to go, and a higher core GPA",
    semesters: ["Paid for", "of", "full-time semesters."],
    late: "A score from May or June still earns the award, and takes one semester off it.",
    onTime: "A score by the March SAT keeps every semester of the award.",
    unsure: `LOSFA's score page prints ${EXCELLENCE.printed} for Excellence, and its April 2026 questions and answers print ${EXCELLENCE.sure}. Between the two, ask LOSFA which one counts for your class.`,
    note: "Your core GPA is the one LOSFA works out from the TOPS core curriculum alone, so ask your counselor for it. The TOPS award amount is set from the tuition your college charged in 2016\u201317, unless the Legislature raises it. TOPS is for Louisiana residents who study full-time at a Louisiana college.",
  },
  adds: {
    headline: "What the same score adds at two universities",
    text: "Louisiana Tech and UL Lafayette print what they pay by score, and their tables start on the same numbers as TOPS.",
    score: "Your SAT score",
    gpa: "Your unweighted GPA",
    gpas: GPAS,
    year: "a year",
    semester: "a semester",
    housing: "toward housing",
    and: "and",
    award: "award",
    to: "to",
    andUp: "and up",
    more: ["more points reach", "which pays"],
    top: "That is its top row for your GPA.",
    starts: "Its table starts at",
    asks: "Its awards ask for a",
    gpaWord: "GPA",
    range: "The middle half of its admitted students who sent a score",
    note: `Louisiana Tech's awards are for four years, and its page doesn't say whether they add to TOPS. UL Lafayette's are for eight semesters. It asks for a ${UL_GPA.toFixed(1)} GPA and the score by February 1 of senior year, and says residents who earn one likely qualify for TOPS too. LSU prints no table by score. Its range is for the admitted students who sent one.`,
  },
  rules: {
    headline: "How to keep every semester",
    items: [
      [
        "The March SAT is the last one that counts in full",
        "LOSFA counts the March national SAT of your senior year, and the April ACT, with no penalty. A qualifying score from a later test, taken before August 1, still earns the award and takes one semester off it.",
      ],
      [
        "Send your score to code 9019",
        "LOSFA is the state office that runs TOPS. When you register for the SAT, add its code, 9019, so College Board sends your score there. For the ACT its code is 1595.",
      ],
      [
        "Ask before you test again after March",
        "LOSFA says your highest score must be used to qualify, even one from after the deadline. If you already have an award and want to try for the next one in May or June, ask LOSFA first what that does to your semesters.",
      ],
      [
        "TOPS is set in ACT scores",
        `The five awards are set at ACT scores of ${STEPS.map((s) => s.act)
          .join(", ")
          .replace(
            /, (\d+)$/,
            " and $1"
          )}, and LOSFA prints the SAT score that equals each one. Louisiana's schools give juniors the ACT in February and March as a state test, so you may have both. TOPS doesn't take an ACT superscore. LOSFA's pages don't say whether SAT sections from two test days can be added, so ask before you count on it.`,
      ],
      [
        `${PERFORMANCE.score} also opens Louisiana Tech`,
        `Louisiana Tech admits a Louisiana resident with a 2.5 core GPA, or with an ${PERFORMANCE.score} and a 2.0. It also asks for placement into college English and math: a 500 in Reading and Writing and a 510 in Math meet it.`,
      ],
      [
        "LSU adds your best sections",
        "LSU asks for an SAT or ACT score from every applicant whose weighted GPA is under 3.5, and counts your best section scores from different test days. For students starting in 2027, its priority date for scholarships was December 6.",
      ],
      [
        "Keep it once you have it",
        `Every award asks for 24 credit hours a year. ${OPPORTUNITY.name} asks for a 2.3 GPA after your first year and a 2.5 after that. ${PERFORMANCE.name}, ${HONORS.name} and ${EXCELLENCE_STEP.name} ask for a 3.0.`,
      ],
    ],
  },
  sources:
    "The numbers come from the state's and the universities' own pages, checked on December 27, 2026. The test dates are College Board's.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** Its share picture: three of the steps. */
export const LOUISIANA_CARD = {
  note: "The SAT score Louisiana's student aid office prints for each TOPS award",
  rows: [OPPORTUNITY, PERFORMANCE, HONORS].map((s) => ({
    name: `TOPS ${s.name}`,
    about: `With a ${gpaSays(s.gpa)} core GPA`,
    score: String(s.score),
  })),
};
