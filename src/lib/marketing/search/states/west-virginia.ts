// West Virginia's article (/sat-scores/west-virginia). Research, with each source: docs/search/states/west-virginia.md.
// New each year: the PROMISE dates and amount, WVU's tuition and scholarship levels (fall), and the class year.
import type { ShareCard } from "../share";
import type { StateArticle } from "./article";

const PROMISE = "https://www.cfwv.com/financial-aid/promise-scholarship";
const MARSHALL = "https://www.marshall.edu/sfa/types-of-aid/merit-based-scholarships/";
const CLIMB = "https://hub.wvu.edu/types-of-aid/scholarships/institutional/climb-higher/2728";

export const WEST_VIRGINIA: StateArticle = {
  slug: "west-virginia",
  name: "West Virginia",
  written: "2026-12-29",
  updated: "2026-12-29",
  checked: "December 2026",
  title: "PROMISE Scholarship: the SAT score you need | Karman Prep",
  description:
    "A 1080 on the SAT and a 3.0 GPA open West Virginia’s PROMISE Scholarship. See the deadlines, what WVU adds on top, and what 1200, 1230 and 1360 open.",
  headline: "What a 1080 gets you in West Virginia",
  lead: "A 1080 on the SAT is the score for the PROMISE Scholarship. With a 3.0 GPA, the state pays up to $5,500 a year for four years at a college in West Virginia. It’s a score many students are already close to: the average in WVU’s fall 2025 first-year class was 1079.",
  opening: [
    {
      p: "Students who have the score can still lose the money by missing a date in March. So start with the dates, then see how much further a higher score takes you.",
    },
  ],
  sections: [
    {
      id: "march",
      title: "Apply by March 1, even without the score",
      blocks: [
        {
          p: "For the class of 2027, two forms are due on March 1, 2027: the PROMISE application and the FAFSA. The state tells students to send both by then even if their score or grades aren’t there yet. It matches your score to your application when it arrives.",
        },
        {
          fine: "PROMISE is for students who finish high school in West Virginia and have lived there with a parent or guardian for the 12 months before the deadline. The state lists a few exceptions, such as for military families.",
        },
        {
          p: "If you miss March 1, you can’t have PROMISE for the fall. A late award may start the next spring, but only if there’s money left.",
        },
      ],
    },
    {
      id: "june",
      title: "You have until June to reach 1080",
      blocks: [
        {
          p: "The June 2027 SAT is the last one that counts for the class of 2027. PROMISE takes your best Reading and Writing and your best Math, even from different test days. So if you have 560 in Math and 500 in Reading and Writing, a 520 in Reading and Writing next time is enough.",
        },
        {
          p: "**Send your scores yourself if you test in the spring.** The state gets SAT scores from February through June on its own, but only in August. To have yours there sooner, send it with code 3456. Send each test, not a combined report, because the state does the combining.",
        },
        { nextDates: 3 },
        {
          fine: "PROMISE takes the ACT too, from a 21. You can’t mix sections from the two tests.",
        },
      ],
    },
    {
      id: "wvu",
      title: "What WVU adds on top",
      blocks: [
        {
          p: `WVU has its own award for West Virginians, the [Climb Higher Scholarship](${CLIMB}). It goes by your GPA, and WVU says its scholarships usually come in addition to PROMISE. This is a year at Morgantown with both.`,
        },
        {
          table: {
            about:
              "What PROMISE and WVU’s Climb Higher Scholarship pay a year at Morgantown, by GPA",
            columns: ["Your GPA", "PROMISE", "From WVU", "Together"],
            key: 2,
            rows: [
              { school: { name: "3.0 to 3.49" }, cells: ["$5,500", "$2,500", "$8,000"] },
              { school: { name: "3.5 to 3.79" }, cells: ["$5,500", "$3,500", "$9,000"] },
              { school: { name: "3.8 or higher" }, cells: ["$5,500", "$4,500", "$10,000"] },
              {
                school: { name: "3.8 or higher, with a 1360" },
                cells: ["$5,500", "$6,000", "$11,500"],
              },
            ],
          },
        },
        {
          fine: "For West Virginia residents who start in fall 2027 and have the score for PROMISE. PROMISE pays $5,500 or the cost of tuition and required fees, whichever is less.",
        },
        {
          p: "Tuition and fees at Morgantown will be at least $12,700 for that year, and more in many majors. Housing and food are extra. If you’re close to a 1360, a spring test can still change the last line: WVU takes new scores until August 1, 2027.",
        },
        {
          p: "If your family’s adjusted gross income is $65,000 or less, look at the [WVU Guarantee](https://hub.wvu.edu/types-of-aid/grants/wvu-guarantee). It can pay the tuition and university fees that your other grants and scholarships leave. It doesn’t cover the athletics fee, which is $250 a semester. The FAFSA is due March 1 for this one too.",
        },
      ],
    },
    {
      id: "higher",
      title: "What opens above 1080",
      blocks: [
        {
          list: [
            "**1200 for nursing at WVU.** With a 520 in Math and a 3.6 GPA, you can be admitted [straight into the nursing program](https://catalog.wvu.edu/undergraduate/schoolofnursing/bsn/). Seats are limited.",
            "**1230 for honors.** With a 3.7 GPA, WVU’s Honors College [invites you to apply](https://www.honors.wvu.edu/admissions/apply-to-honors-foundations/apply-to-honors-as-an-incoming-freshman). With a 3.5, [Marshall’s](https://www.marshall.edu/honors/prospective-students/) invites you to join, and there’s no application.",
            "**1360 for the top scholarships.** At WVU it takes a 3.8 GPA and pays $6,000 a year. At Marshall it takes a 3.9 and pays up to $5,500.",
          ],
        },
        {
          p: `If you’re choosing between the two, ask Marshall how its award works with PROMISE. [Other grants and scholarships can lower it](${MARSHALL}), so the two may not simply add up.`,
        },
      ],
    },
    {
      id: "juniors",
      title: "Juniors take the SAT at school in April",
      blocks: [
        {
          p: "West Virginia’s 11th graders take the SAT during the school day, between April 5 and April 16 in 2027. If you’re in the class of 2028, that’s a real SAT, so give it the same practice you would give one on a Saturday.",
        },
        {
          p: "Whatever you score, you’ll have the summer and the fall of senior year to raise either section.",
        },
      ],
    },
    {
      id: "keeping-it",
      title: "How to keep PROMISE",
      blocks: [
        {
          p: "PROMISE pays for up to eight semesters toward a bachelor’s degree. Each year, you need a 2.75 GPA and 30 credits. College classes you took in high school count in that GPA, but not in the 30 credits, so take them seriously.",
        },
      ],
    },
    {
      id: "where-you-stand",
      title: "Find out where you stand",
      blocks: [
        {
          p: "A full practice test tells you how far you are from 1080, or from 1360. You’ll see your score in each section and the skills that cost you the most points.",
        },
        { test: "Take a free practice test" },
      ],
    },
  ],
  sources: [
    ["the state’s PROMISE requirements", `${PROMISE}/how-it-works/`],
    ["what PROMISE pays", `${PROMISE}/award-information/`],
    ["how to keep it", `${PROMISE}/renew-your-scholarship/`],
    ["WVU’s scholarships", CLIMB],
    [
      "WVU’s tuition for 2027",
      "https://wvutoday.wvu.edu/stories/2026/11/13/to-provide-certainty-wvu-sets-tuition-housing-dining-rates-for-next-academic-year",
    ],
    ["WVU’s facts", "https://www.wvu.edu/about-wvu/wvu-facts/"],
    ["Marshall", MARSHALL],
  ],
};

/** Its share picture (search/share.ts). */
export const WEST_VIRGINIA_CARD: Omit<ShareCard, "title"> = {
  note: "What each SAT score opens for a West Virginia student",
  rows: [
    { name: "PROMISE Scholarship", about: "Up to $5,500 a year, with a 3.0 GPA", score: "1080" },
    {
      name: "WVU and Marshall honors",
      about: "An invitation, with a 3.7 or a 3.5 GPA",
      score: "1230",
    },
    { name: "WVU’s top scholarship", about: "$6,000 a year, with a 3.8 GPA", score: "1360" },
  ],
};
