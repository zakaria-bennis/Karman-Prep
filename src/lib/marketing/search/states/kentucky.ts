// Kentucky: its facts and every word on its page (/sat-scores/kentucky). Research, with each source:
// docs/search/states/kentucky.md. The ruler and the sums: kentucky-kees.ts. New each year: the universities' award
// tables (WKU and UK print theirs each August), EKU's last day for a new score, which test the state gives its
// juniors (the ACT in spring 2027), and the readiness scores (the chart runs to spring 2028).
import {
  actOf,
  CAMPUSES,
  counted,
  FIRST,
  LAST,
  nextCampus,
  nextNotch,
  NOTCHES,
  ODD,
  type Gpa,
  type Scores,
} from "./kentucky-kees";
import { dollars } from "./measure";
import type { StateFacts } from "./types";

const LAW = "https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=53793";
const TABLE = "https://apps.legislature.ky.gov/law/kar/titles/011/015/090/";
const [UK, , EKU, WKU] = CAMPUSES;

export const KENTUCKY: StateFacts = {
  slug: "kentucky",
  name: "Kentucky",
  checked: "December 27, 2026",
  sources: [
    ["The KEES law (KRS 164.7879)", LAW],
    ["The state's SAT to ACT table (11 KAR 15:090)", TABLE],
    ["KHEAA on KEES", "https://www.kheaa.com/web/scholarships-grants.faces"],
    [
      "The state's exam for juniors",
      "https://www.education.ky.gov/AA/Assessments/Pages/College_Admissions_Exam.aspx",
    ],
    ["The ACT in spring 2027", "https://content.govdelivery.com/accounts/KYDE/bulletins/4333b77"],
    [
      "The readiness scores",
      "https://cpe.ky.gov/policies/academicaffairs/academicreadinessindicators2025-28.pdf",
    ],
    ["What readiness means", "https://cpe.ky.gov/ourwork/collegereadiness.html"],
    ["UK's scholarships", UK.url],
    ["EKU's merit awards", EKU.url],
    ["WKU's scholarships", WKU.url],
  ],
};

const each = "for each year of college";
/** An ACT composite as the ruler names it. */
export const actSays = (act: number) => (act >= LAST.act ? `${LAST.act} or above` : String(act));

/** The score box, which knows the SAT only. */
export function scoreSays(sat: number): string {
  const act = actOf(sat);
  const next = nextNotch({ sat, act: null });
  if (act === null)
    return `You're ${FIRST.from - sat} points from ${FIRST.from}, where Kentucky's KEES bonus begins: ${dollars(FIRST.pays)} ${each}.`;
  const now = `In KEES, ${sat} counts as an ACT ${actSays(act)}: ${dollars(counted({ sat, act: null }).pays)} ${each}.`;
  if (next)
    return `${now} ${next.togo} more points reach ${next.notch.from}, which pays ${dollars(next.notch.pays)}.`;
  const campus = nextCampus(sat);
  return campus
    ? `${now} That is the top of the bonus. ${campus.score - sat} more points reach ${campus.score}, the score for ${campus.short}'s ${dollars(campus.pays)} award.`
    : `${now} That is the top of the bonus.`;
}
/** The score to study for: the next notch, and past the ruler the next university's score. */
export const nextScore = (scores: Scores) =>
  nextNotch(scores)?.notch.from ?? nextCampus(scores.sat)?.score ?? null;

/** Which score KEES uses, as a sentence. */
export function verdict(scores: Scores): string {
  const { by, notch, bySat, pays } = counted(scores);
  if (by === "none" || !notch)
    return `Neither score is on the ruler yet. The first notch is an SAT of ${FIRST.from} or an ACT of ${FIRST.act}.`;
  const money = `${dollars(pays)} ${each}`;
  if (by === "both")
    return `Your SAT and your ACT stand on the same notch, ACT ${actSays(notch.act)}: ${money}.`;
  if (by === "act")
    return `KEES counts your ACT ${actSays(notch.act)}: ${money}. Your SAT stands ${bySat ? `at ACT ${bySat.act}` : "below the first notch"}.`;
  const other =
    scores.act !== null && scores.act >= FIRST.act ? `, above your ACT ${scores.act}` : "";
  return `KEES counts your SAT. ${scores.sat} stands at ACT ${actSays(notch.act)}${other}: ${money}.`;
}
/** What the next notch would add. */
export function nextSays(scores: Scores): string | null {
  const next = nextNotch(scores);
  if (!next) return null;
  return `${next.togo} more SAT points reach ${next.notch.from}, which stands at ACT ${actSays(next.notch.act)}: ${dollars(next.notch.pays)}, ${dollars(next.adds)} more a year.`;
}
/** Where a score stands against a university's. */
export const campusSays = (sat: number, asked: number) =>
  sat >= asked ? "Your score is there" : `${asked - sat} points to go`;

const GPAS: readonly (readonly [Gpa, string])[] = [
  [2.5, "2.5"],
  [3, "3.0"],
  [3.5, "3.5"],
  [4, "4.0"],
];

export const KENTUCKY_PAGE = {
  title: "KEES money by SAT score: what Kentucky pays | Karman Prep",
  description:
    "Kentucky's KEES scholarship counts an SAT score in ACT points. Set your SAT and your ACT, see which one the state uses, what it pays, and what the next notch adds.",
  headline: "What Kentucky's KEES pays for your SAT score",
  lede: `Kentucky's state scholarship, KEES, adds a bonus for your best test score. It counts in ACT points, so the state turns an SAT score into an ACT score first. The bonus begins at an SAT of ${FIRST.from} and grows at 13 higher scores, up to ${dollars(LAST.pays)} ${each} at ${LAST.from}.`,
  ruler: {
    headline: "Your SAT on Kentucky's ruler",
    text: "Set your SAT score. If you have an ACT score too, set it. KEES uses whichever one stands higher on the ruler.",
    sat: "Your SAT score",
    act: "Your ACT composite, if you have one",
    none: "None",
    edges: ["SAT", "Counts as ACT", "Adds a year"],
    marks: { sat: "Your SAT", act: "Your ACT" },
    under: `Under ${FIRST.from}`,
    up: "and up",
    top: "That is the top of the KEES bonus. A little higher, the universities start paying.",
    odd: `The state's table prints ${ODD.printed} beside ${ODD.score}, and ${ODD.counted} beside 1070 and 1090. This ruler counts ${ODD.score} as ${ODD.counted}. If ${ODD.score} is your score, ask KHEAA which one it used: a ${ODD.printed} pays ${dollars(NOTCHES[ODD.printed - FIRST.act].pays)}.`,
    note: "KEES adds your Reading and Writing score and your Math score from one test day, and it uses your highest score from before you graduate from high school.",
  },
  account: {
    headline: "Your whole KEES account",
    text: "The test bonus is the smaller part. Each year of high school adds its own amount for your grades, and the bonus goes on top.",
    gpa: "Your GPA in a usual year of high school",
    gpas: GPAS,
    lines: [
      "Four years of grades",
      "Your test score",
      "Each year of college",
      "Over four years of college",
    ],
    note: "This counts all four years of high school at the same GPA. The state's table goes by tenths, from $125 for a year at 2.5 to $500 for a year at 4.0, so a year at 3.7 adds $425. A year under 2.5 adds nothing.",
  },
  campus: {
    headline: "Past the top of the ruler",
    text: `KEES stops growing at ${LAST.from}. From ${UK.score} up, the same score starts to earn more from the universities themselves. Each one asks for a GPA with it.`,
    asks: "Asks",
    with: "with a GPA of",
    pays: "a year",
    note: "The GPAs are unweighted. UK's and WKU's tables are for students who start in fall 2027, and EKU's page names no year. UK says its awards are not guaranteed and that the money has run out early in past years. EKU's are for Kentucky students who live on campus. Next year's tables are not out yet.",
  },
  rules: {
    headline: "How to get the most from your score",
    items: [
      [
        "The class of 2028 takes the ACT at school",
        "Kentucky gives every public school junior one college admissions exam, free, during the school day. In spring 2026 it was the SAT. In spring 2027 it is the ACT. So for the class of 2028 an SAT is a second try on a different test, and KEES uses whichever score stands higher on its table.",
      ],
      [
        "Class of 2027: your school SAT counts",
        "KEES's rules go by the date of an SAT, not by where you sat for it. The one you took at school in March or April 2026 is on the ruler like any other, and a higher one before graduation takes its place.",
      ],
      [
        "Only a score from before graduation counts",
        "The law uses the highest score you reach by the day you graduate from high school. A test after that adds nothing to KEES.",
      ],
      [
        "One test day, not your best sections",
        "KEES takes both section scores from a single test day. UK and WKU say they do not combine test days for their scholarships either.",
      ],
      [
        "Eastern Kentucky takes a new score until June 30",
        "EKU lists June 30 as the last day a new SAT or ACT score can raise a merit award for the school year. UK's December 1 date for fall 2027 has passed, and WKU asks its fall 2027 students to be admitted by December 31, 2026.",
      ],
      [
        "490 and 510 start you in credit classes",
        "At Kentucky's public colleges a 490 in Reading and Writing counts as ready in English and in reading, and a 510 in Math as ready for quantitative reasoning, a first college math class. College algebra asks for a 540 and calculus for a 640. Under a mark, the college adds a support class in that subject.",
      ],
      [
        "AP and IB scores can add more",
        "If your family qualified for free or reduced-price lunch in any year of high school, each AP score of 3, 4 or 5 adds $200, $250 or $300 to a year of college. IB scores of 5, 6 and 7 add the same amounts.",
      ],
      [
        "Keeping KEES in college",
        "You need a 2.5 college GPA at the end of your first year, and a 3.0 after that for the full amount. KEES lasts for up to eight semesters, within five years of your high school graduation.",
      ],
    ],
  },
  sources:
    "The numbers come from Kentucky's laws, its agencies and the universities' own pages, checked on December 27, 2026.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** Its share picture: where the bonus begins, its middle and its top. */
const MIDDLE = NOTCHES[6];
const row = (name: string, n: (typeof NOTCHES)[number]) => ({
  name,
  about: `${dollars(n.pays)} for each year of college`,
  score: String(n.from),
});
export const KENTUCKY_CARD = {
  note: "Three of the fourteen notches on the state's table",
  rows: [
    row("The bonus begins", FIRST),
    row("Halfway up", MIDDLE),
    row("The top of the bonus", LAST),
  ],
};
