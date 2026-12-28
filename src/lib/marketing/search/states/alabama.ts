// Alabama: its facts and every word on its page (/sat-scores/alabama). Research, with each source:
// docs/search/states/alabama.md. The price lists: alabama-tags.ts. New each year: all four lists (each names the
// year it is for; these are for students starting in 2027), Auburn's chart and its table of SAT equivalents, the
// dates under "The days that are left", and the state's ACT day (its memo each January).
import {
  adds,
  AUBURN_TOP,
  nearest,
  tagOf,
  UAH_GRID,
  UAH_NO_SCORE,
  UAH_SCORES,
  UNIVERSITIES,
  type Gpa,
  type Pays,
  type Step,
  type Student,
} from "./alabama-tags";
import { dollars } from "./measure";
import type { StateFacts } from "./types";

const [UA, UAB, AUBURN, UAH] = UNIVERSITIES;
const UA_RULES = "https://afford.ua.edu/scholarships/faq/";
const UA_ADMISSION = "https://admissions.ua.edu/freshman/requirements/";
const AUBURN_RULES = "https://auburn.edu/admissions/faq.php";
const AUBURN_EQUAL = "https://www.auburn.edu/testscores";
const ACT_DAY =
  "https://www.alabamaachieves.org/memos/fy26-2017-assessment-testing-dates-for-2026-2027/";

export const ALABAMA: StateFacts = {
  slug: "alabama",
  name: "Alabama",
  checked: "December 27, 2026",
  sources: [
    ["Alabama's scholarship list", UA.url],
    ["Alabama's scholarship rules", UA_RULES],
    ["Alabama's admission requirements", UA_ADMISSION],
    ["UAB's scholarship list", UAB.url],
    ["Auburn's scholarship chart", AUBURN.url],
    ["Auburn's SAT equivalents", AUBURN_EQUAL],
    ["Auburn's test rules", AUBURN_RULES],
    ["UAH's scholarship list", UAH.url],
    ["The state's ACT day", ACT_DAY],
  ],
};

/** A step's price as it stands on a tag. */
export const price = (pays: Pays) =>
  pays === "tuition" ? "Tuition" : pays === "more" ? "Tuition and more" : dollars(pays);
/** The same inside a sentence. */
const worth = (pays: Pays) =>
  typeof pays === "number"
    ? `${dollars(pays)} a year`
    : pays === "more"
      ? "tuition and more"
      : "tuition";

/** The GPA the score box speaks for: it has a score and no grades to go by. */
const BOX_GPA: Gpa = 3.5;
const DAY = [UA, UAB] as const;
const boxTag = (at: (typeof DAY)[number], score: number) =>
  tagOf(at, { day: score, best: score, gpa: BOX_GPA });
/** The next score that pays more at Alabama or UAB with a 3.5. */
export function nextScore(score: number): number | null {
  const next = DAY.flatMap((at) => boxTag(at, score).next?.from ?? []);
  return next.length ? Math.min(...next) : null;
}
/** The score box: what the number alone pays where one test day counts. */
export function scoreSays(score: number): string {
  const tags = DAY.map((at) => ({ at, ...boxTag(at, score) }));
  const got = tags.filter((t) => t.step);
  const goal = nextScore(score);
  const then = tags.find((t) => t.next?.from === goal);
  const more = then?.next
    ? `${then.next.from - score} more points reach ${then.next.from}, which pays ${worth(then.next.pays)} at ${then.at.short}.`
    : "";
  if (!got.length)
    return then?.next
      ? `With a 3.5 GPA, you're ${then.next.from - score} points from ${then.next.from} on one test day, which pays ${worth(then.next.pays)} at ${then.at.short}.`
      : "";
  const pays = got.map((t) => `${worth(t.step!.pays)} at ${t.at.short}`).join(" and ");
  return `With a 3.5 GPA, ${score} on one test day pays ${pays}. ${more}`.trim();
}

/** Under the tags: the one step that is fewest points away, and which kind of points they are. */
export function nearestSays(s: Student): string {
  const near = nearest(s);
  if (!near) return "You're at the top of all four lists.";
  const gain = adds(tagOf(near.at, s));
  const how = near.at.counts === "day" ? "on one test day" : "on your superscore";
  const pays = gain ? `${dollars(gain)} more a year` : worth(near.step.pays);
  return `${near.togo} more points ${how} reach ${near.step.name} at ${near.at.short}: ${pays}.`;
}

const GPA_BANDS: readonly (readonly [Gpa, string])[] = [
  [3, "3.0 to 3.49"],
  [3.5, "3.5 to 3.74"],
  [3.75, "3.75 to 3.99"],
  [4, "4.0 or higher"],
];

/** What the grid pays at UAH's top score with a GPA, against what it prints for that GPA with no score. */
const uahAdds = (gpa: Gpa) => {
  const top = UAH_GRID[gpa].at(-1)!;
  return `${dollars(UAH_NO_SCORE[gpa])} a year with a GPA of ${gpa} and no score. A ${UAH_SCORES.at(-1)} superscore with the same GPA is ${worth(top)}`;
};

export const ALABAMA_PAGE = {
  title: "What an SAT score pays in Alabama | Karman Prep",
  description:
    "Set your GPA, your best SAT test day and your superscore, and see the scholarship Alabama, Auburn, UAB and UAH each print for Alabama residents, and the points to the next one.",
  headline: "What your SAT score pays in Alabama",
  lede: "Alabama's public universities print a price list for residents: this score, this GPA, this many dollars a year. Alabama and UAB read the total from one test day. Auburn and UAH add up your best sections from every day you tested.",
  tags: {
    headline: "Your price at four universities",
    text: "Each university reads one of your two scores. Set both, pick your GPA, and each tag shows the scholarship that university prints for you and how far the next one is.",
    day: "Your best test day",
    best: "Your superscore",
    bestSays:
      "Your best Reading and Writing plus your best Math, from any test days. Tested once? It is the same number.",
    gpa: "Your high school GPA",
    gpas: GPA_BANDS,
    rails: {
      day: {
        name: "One test day",
        says: "Alabama and UAB read both sections from the same day.",
      },
      best: {
        name: "Best sections",
        says: "Auburn and UAH take your best section from each day.",
      },
    },
    /** The small picture beside each name: two test days, two sections, and the ones that count. */
    picture: { days: ["Day 1", "Day 2"], sections: ["R&W", "Math"] },
    reads: "reads",
    year: "a year",
    none: "Under its first step",
    noGpa: "Its chart starts at a 3.5 GPA",
    togo: "points to",
    top: "The top of its list",
    nearest: "Your nearest step",
    note: `These are the lists for Alabama residents who start college in 2027. Alabama reads your GPA at the end of junior year. Auburn's chart is a guide, not a promise: it shows what Auburn awarded residents it admitted early, and its top award is resident tuition and student services fees, ${dollars(AUBURN_TOP)} for 2027\u201328.`,
  },
  rules: {
    headline: "How to move up a step",
    items: [
      [
        "At Alabama and UAB, plan for one whole good day",
        "Alabama takes an SAT total from a single test date for its scholarships and does not use superscores. UAB does not consider superscores for admission or for scholarships. A better Math score on a second day helps there only if Reading and Writing holds up on that same day.",
      ],
      [
        "At Auburn and UAH, one better section is enough",
        "Auburn adds your highest Reading and Writing score and your highest Math score from all your test days, and uses that for admission and scholarships. UAH's awards go by your superscore too. So a second test can go all in on your weaker section.",
      ],
      [
        "A 3.5 GPA is worth a whole step",
        "At Alabama and UAB the same score pays one step more with a 3.5 than with a 3.0. A 1260 on one day is $6,000 a year at Alabama with a 3.2, and $7,000 with a 3.6.",
      ],
      [
        "What a score adds at UAH",
        `UAH prints ${uahAdds(3.75)}. With a 4.0 it is ${dollars(UAH_NO_SCORE[4])} a year with no score, and tuition with a ${UAH_SCORES.at(-1)}.`,
      ],
      [
        "Send the scores the official way",
        "Alabama counts only official scores sent by the testing agency for its automatic scholarships. Its SAT code is 1830. Auburn's is 1005, and Auburn asks you to send your scores yourself.",
      ],
      [
        "The ACT stands on the same lists",
        "Alabama, UAB and UAH print an ACT score beside every SAT score, and Auburn says it gives no preference to either test. Take both, and send the one that lands on the higher step.",
      ],
    ],
  },
  dates: {
    headline: "The days that are left",
    text: "A score only counts if it arrives in time. These are the dates each university prints.",
    seniors: {
      headline: "If you graduate in 2027",
      items: [
        [
          "Alabama: the priority date has passed",
          "Alabama asked for the application and official scores by December 4, 2026. It says students who missed that date are considered for scholarships as funds allow.",
        ],
        [
          "Auburn: new scores by January 11",
          "Auburn asked for a complete application by December 1 to be read for its merit scholarships. For those students, new scores count if Auburn receives them by January 11, 2027. Its last day to apply for admission is February 1.",
        ],
        [
          "UAB: the December test is the last",
          "UAB says the December SAT of senior year is the final score it considers. It asks for the application by January 15, and its page says the deadline for Alabama freshmen was extended to February 23.",
        ],
        [
          "UAH: a better score counts until May 15",
          "UAH needs no separate scholarship application. Scores that arrive after May 15, 2027 are not considered for a higher award, so a spring test can still move you up.",
        ],
      ],
    },
    juniors: {
      headline: "If you graduate in 2028",
      items: [
        [
          "The state gives you the ACT on March 9",
          "Alabama's public schools give juniors the ACT with Writing on March 9, 2027, with a makeup on April 6. The state says its dates can change, so ask your counselor.",
        ],
        [
          "Alabama will ask every 2028 applicant for a score",
          "Alabama's admissions page says all students applying to enroll in 2028 will be required to submit test scores. Its automatic scholarships already need one.",
        ],
        [
          "Your year gets its own list",
          "Each university prints these lists for one year and can change them. The steps on this page are for 2027, so read your year's list on the university's own page before you count on a number.",
        ],
      ],
    },
  },
  sources:
    "The numbers come from the universities' and the state's own pages, checked on December 27, 2026.",
  end: {
    headline: "Find out where you stand today",
    text: "Take one full-length practice test free. You'll get a score out of 1600 and the skills that cost you the most points.",
    button: "Take a free practice test",
  },
} as const;

/** The first score that reaches a step, as the share picture prints it. */
const first = (steps: readonly Step[], pays: Pays) => {
  const found = steps.find((one) => one.pays === pays);
  if (!found) throw new Error(`no step pays ${String(pays)}`);
  return String(found.from);
};
export const ALABAMA_CARD = {
  note: "The SAT score each university prints for its top award with a 3.5 GPA",
  rows: [
    {
      name: UA.name,
      about: "Tuition, on one test day",
      score: first(UA.steps[3.5], "tuition"),
    },
    {
      name: UAB.name,
      about: `${dollars(12000)} a year, on one test day`,
      score: first(UAB.steps[3.5], 12000),
    },
    {
      name: UAH.name,
      about: `${dollars(7000)} a year, best sections`,
      score: first(UAH.steps[3.5], 7000),
    },
  ],
};
