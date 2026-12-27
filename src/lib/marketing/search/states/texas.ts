// Texas: its facts and every word on its page (/sat-scores/texas). Research, with each source:
// docs/search/states/texas.md. The doors: texas-doors.ts. Texas Tech's award: texas-award.ts. New each year: the
// four assured admission tables (they name no year; read them again each August), Texas Tech's award table, UT
// Austin's automatic share (its letter to the state each fall), and Texas A&M's decision on scores for 2028
// (due by the end of June 2027).
import { AT_ANY_RANK, DOORS, lockOf, type Rank } from "./texas-doors";
import { FIRST_ROW, type Gpa } from "./texas-award";
import type { StateFacts } from "./types";

const TECH_AWARD = "https://www.depts.ttu.edu/scholarships/incFreshman.php";
const [NORTH_TEXAS, STATE, TECH, HOUSTON, DALLAS, AGGIES, AUSTIN] = DOORS;

export const TEXAS: StateFacts = {
  slug: "texas",
  name: "Texas",
  checked: "December 27, 2026",
  sources: [
    ["Texas Tech's assured admission", TECH.url],
    ["Texas State's assured admission", STATE.url],
    ["Houston's automatic admission", HOUSTON.url],
    ["North Texas's guaranteed admission", NORTH_TEXAS.url],
    ["UT Austin's automatic admission", AUSTIN.url],
    ["UT Austin's requirements", "https://admissions.utexas.edu/apply/freshman/"],
    ["Texas A&M's freshman admission", AGGIES.url],
    ["UT Dallas's requirements", DALLAS.url],
    ["Texas Tech's merit awards", TECH_AWARD],
    [
      "The state's placement test",
      "https://tea.texas.gov/academics/college-career-and-military-prep/the-tsia-texas-success-initiative-assessment",
    ],
    [
      "The test the state pays for",
      "https://tea.texas.gov/academics/college-career-and-military-prep/house-bill-3-college-preparation-assessment-reimbursements",
    ],
  ],
};

const names = (list: readonly string[]) =>
  list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;

/** The score box: what the number alone does, whatever the class rank. */
export function scoreSays(score: number): string {
  const sure = AT_ANY_RANK.filter((a) => score >= a.score);
  const next = AT_ANY_RANK.find((a) => score < a.score);
  if (!sure.length && next)
    return `You're ${next.score - score} points from ${next.score}, the score that makes admission sure at ${next.door.short} with any class rank.`;
  const got = `${score} makes admission sure at ${names(sure.map((a) => a.door.short))} with any class rank.`;
  return next
    ? `${got} ${next.score - score} more points reach ${next.score}, which does the same at ${next.door.short}.`
    : got;
}
export const nextScore = (score: number) => AT_ANY_RANK.find((a) => a.score > score)?.score ?? null;

const RANKS: readonly (readonly [Rank, string])[] = [
  [5, "Top 5%"],
  [10, "Top 10%"],
  [25, "Top 25%"],
  [30, "Top 30%"],
  [50, "Top 50%"],
  [75, "Top 75%"],
  [100, "Below that"],
];
const GPA_BANDS: readonly (readonly [Gpa, string])[] = [
  [3.96, "3.96 to 4.0"],
  [3.86, "3.86 to 3.95"],
  [3.76, "3.76 to 3.85"],
  [3.66, "3.66 to 3.75"],
  [3.5, "3.5 to 3.65"],
  [3, "3.0 to 3.49"],
];

export const TEXAS_PAGE = {
  title: "What an SAT score is worth in Texas | Karman Prep",
  description:
    "Set your class rank and SAT score and see which Texas public universities admit you for sure: North Texas, Texas State, Texas Tech and Houston print the score.",
  headline: "What your SAT score is worth in Texas",
  lede: "Texas admits by class rank first. The top 10% of a Texas high school class are admitted automatically at the state's public universities, and UT Austin takes the top 5%. Below that, four universities print the SAT score that makes admission sure.",
  doors: {
    headline: "The doors your score opens",
    text: "Set your score and pick your class rank. A door stands open when the university's own rule admits you for sure.",
    score: "Your SAT score",
    rank: "Your class rank",
    ranks: RANKS,
    open: "doors open for sure",
    of: "of",
    asks: "Asks",
    byRank: "Open by rank",
    byScore: "Open with your score",
    togo: "points to go",
    review: "No sure score at this rank",
    lock: { rank: "Your rank", review: "No score" },
    or: "or a GPA of",
    note: "Pick the first rank that fits you. These are for students at Texas high schools that rank their classes. A sure yes still needs a finished application, sent on time. A closed door isn't a no: it means no rank or score on this page settles it.",
  },
  award: {
    headline: "What your score pays at Texas Tech",
    text: "Texas Tech prints one table for its Presidential Merit Scholarship: your SAT score down the side, your GPA across the top.",
    score: "Your SAT score",
    gpa: "Your unweighted GPA",
    gpas: GPA_BANDS,
    pays: ["Texas Tech pays", "a year"],
    under: `The table starts at ${FIRST_ROW}`,
    row: "to",
    you: "You",
    more: ["more points reach", "which pays", "a year"],
    top: "That is the top row for your GPA.",
    note: "Texas Tech printed this table for the 2026\u201327 school year and says it can change. It adds your best section scores from different test days, and it promises the award to freshmen it admits by April 1. A GPA under 3.0 is not on the table.",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "480 and 530 skip the state's placement test",
        "Texas public colleges use the TSI Assessment to place new students. A 480 in Reading and Writing exempts you from its reading and writing sections, and a 530 in Math from its math section. Each one counts by itself, for five years from your test date.",
      ],
      [
        "Know which test days count",
        "Texas Tech adds your best Reading and Writing score and your best Math score, even from different days. Texas State counts one test day only. Houston uses your highest total.",
      ],
      [
        "UT Austin asks every applicant for a score",
        "It admits the top 5% automatically for fall 2027, and again for fall 2028. Everyone, in the top 5% or not, sends at least one official SAT or ACT score. Its SAT code is 6882.",
      ],
      [
        "Texas A&M plans to ask the class of 2028 for a score",
        "Texas A&M says it intends to require SAT or ACT scores from students who apply for spring or fall 2028. Its Board of Regents has to approve that first, and the final rule is due by the end of June 2027.",
      ],
      [
        "The state pays for one test",
        "Texas pays school districts back for one SAT, ACT or TSI Assessment for each eligible student: juniors who test from January through July, and seniors who test from September through July. The money goes to your district, so ask your counselor which test your school gives, and when.",
      ],
      [
        "With no class rank, the score stands in",
        "A homeschool gives no class rank, so three universities read the score in its place. Texas A&M counts a 1290 as the top 10%, starting with fall 2027 applicants. UT Dallas reads a 1320 as a top 10% rank. UT Austin admits these students automatically at 1570, through spring 2028.",
      ],
    ],
  },
  sources:
    "The numbers come from the universities' and the state's own pages, checked on December 27, 2026.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** Its share picture: three of the scores, and the rank each one is for. */
const sure = (door: (typeof DOORS)[number], rank: Rank) => {
  const lock = lockOf(door, rank);
  if (lock.by !== "score") throw new Error(`${door.short} prints no score for rank ${rank}`);
  return String(lock.score);
};
export const TEXAS_CARD = {
  note: "The SAT score each university prints for sure admission",
  rows: [
    { name: NORTH_TEXAS.name, about: "With any class rank", score: sure(NORTH_TEXAS, 100) },
    { name: TECH.name, about: "In the top quarter of your class", score: sure(TECH, 25) },
    { name: HOUSTON.name, about: "With any class rank", score: sure(HOUSTON, 100) },
  ],
};
