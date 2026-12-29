// Texas's article (/sat-scores/texas; founder, 2026-12-28: "Yes, build this"). Research, with each source: docs/search/states/texas.md. New each year: each
// university's own table (August), Texas Tech's scholarship (fall), Texas A&M's data set and its rule for 2028 (June).
import type { ShareCard } from "../share";
import type { StateArticle } from "./article";

const TECH = { name: "Texas Tech", logo: "texastech" };
const STATE = { name: "Texas State", logo: "texasstate" };
const UTA = { name: "UT Arlington", logo: "uta" };
const UTSA = { name: "UT San Antonio", logo: "utsa" };

export const TEXAS: StateArticle = {
  slug: "texas",
  name: "Texas",
  written: "2026-12-29",
  updated: "2026-12-29",
  checked: "December 2026",
  title: "What SAT score guarantees admission in Texas? | Karman Prep",
  description:
    "The SAT scores that guarantee admission at Texas Tech, Houston, Texas State and more, how UT Austin and Texas A&M decide, and what a score pays.",
  headline: "What SAT score guarantees admission in Texas?",
  lead: "Several public universities in Texas publish the SAT score that guarantees you a place. At Texas Tech, Texas State, UT Arlington and UT San Antonio, that score depends on your class rank. At North Texas an 1100 is enough at any rank, and at Houston a 1250 is.",
  opening: [
    {
      p: "UT Austin and Texas A&M decide differently, and both are explained below. So is a scholarship at Texas Tech where 10 more points can be worth $1,500 a year.",
    },
  ],
  sections: [
    {
      id: "class-rank",
      title: "The score for your class rank",
      blocks: [
        {
          p: "Find the quarter of your class you’re in, then read across. If you have that score or a higher one, the university guarantees you admission.",
        },
        {
          table: {
            about: "The SAT score that guarantees admission at four universities, by class rank",
            columns: ["University", "Top quarter", "Second quarter", "Third quarter"],
            key: 1,
            rows: [
              { school: TECH, cells: ["1180", "1240", "1280"] },
              { school: UTSA, cells: ["No minimum", "1170", "Full review"] },
              { school: UTA, cells: ["No minimum", "1130", "1250"] },
              { school: STATE, cells: ["No minimum", "1090", "1250"] },
            ],
          },
        },
        {
          fine: "Texas Tech has no minimum for the top 10%. In the last quarter of the class, Texas State guarantees a place from a 1330, and the others read your whole application. UT Arlington also lists at least 5 advanced credits beside the 1130 and 9 beside the 1250, such as AP or dual enrollment, so ask its admissions office what you need. With a 3.25 GPA, it guarantees you a place at any rank. Texas State also asks for the Distinguished diploma or an equivalent.",
        },
        {
          p: "Missing the number isn’t a no. The university then reads your whole application, including your grades, your classes and your essay.",
        },
        {
          p: "Check your major too. At Texas Tech, business and engineering only take students who meet the table.",
        },
      ],
    },
    {
      id: "score-alone",
      title: "Houston and North Texas",
      blocks: [
        {
          p: "These two don’t need your class rank and your score together. One of them is enough.",
        },
        {
          list: [
            "**University of Houston:** a 1250 on the SAT, or a 3.5 GPA in English, math, science and social studies, or a place in the top 10% of your class.",
            "**University of North Texas:** an 1100 on the SAT, or a 3.25 GPA, or a place in the top 30% of your class.",
          ],
        },
        {
          p: "This helps most if your rank doesn’t show what you can do. At a very competitive high school, a student in the middle of the class can still have the score.",
        },
      ],
    },
    {
      id: "ut-austin-texas-am",
      title: "UT Austin and Texas A&M",
      blocks: [
        {
          p: "Here, class rank decides who gets in automatically. Texas A&M takes students in the top 10% of a Texas high school. UT Austin takes the [top 5%](https://admissions.utexas.edu/apply/review-decision-process/) for fall 2027. Everyone else gets a full review.",
        },
        {
          p: "**UT Austin asks every applicant for a test score,** even in the top 5%. Being admitted automatically doesn’t get you your major. The university chooses that by reading your whole application, and your SAT score is part of it.",
        },
        {
          p: "**At Texas A&M, the middle half scored from 1160 to 1390,** counting the new students of fall 2025 who sent an SAT score. Half of them had a 1280 or higher. If you’re outside the top 10%, 1280 is a good first target and 1390 puts you near the top quarter.",
        },
        {
          p: "If you’re a junior now, there’s one more thing to know. Texas A&M [plans to ask for the SAT or ACT again](https://admissions.tamu.edu/apply/freshman/index.html) from students who start in 2028. Its board still has to approve it, and the final rule is due by the end of June 2027. Plan to have a score ready.",
        },
      ],
    },
    {
      id: "texas-tech-scholarship",
      title: "What your score pays at Texas Tech",
      blocks: [
        {
          p: "Texas Tech prints what each score is worth. Its Presidential Merit Scholarship is guaranteed if you’re admitted by April 1, and you don’t need a separate application. This is the amount per year for three of its six GPA levels.",
        },
        {
          table: {
            about: "Texas Tech’s Presidential Merit Scholarship per year, by SAT score and GPA",
            columns: ["SAT score", "GPA 3.96 to 4.0", "GPA 3.66 to 3.75", "GPA 3.0 to 3.49"],
            key: 1,
            rows: [
              { school: { name: "1500 to 1600" }, cells: ["$9,000", "$5,500", "$4,000"] },
              { school: { name: "1400 to 1490" }, cells: ["$8,000", "$4,500", "$3,000"] },
              { school: { name: "1300 to 1390" }, cells: ["$6,500", "$3,000", "$1,500"] },
              { school: { name: "1200 to 1290" }, cells: ["$6,000", "$2,500", "$1,000"] },
              { school: { name: "1100 to 1190" }, cells: ["$5,000", "$1,500", "$1,000"] },
            ],
          },
        },
        {
          fine: "For the 2026 to 2027 school year. GPAs are unweighted. To keep the award you need 30 credit hours a year and a college GPA from 3.0 to 3.5, depending on the amount. See [all six GPA levels](https://www.depts.ttu.edu/scholarships/incFreshman.php).",
        },
        {
          p: "Look at the step from 1390 to 1400. Those 10 points add $1,500 a year at every GPA. If you’re just under a line like that, one more test is worth it. Texas Tech accepts a higher score until April 1 before you start, even after you’re admitted.",
        },
      ],
    },
    {
      id: "one-day-or-best",
      title: "One test day or your best sections",
      blocks: [
        {
          p: "Texas universities don’t all count two tests the same way.",
        },
        {
          list: [
            "**Texas Tech and UT Arlington** put your highest Reading and Writing score together with your highest Math score, even from different days.",
            "**Texas A&M and Texas State** use your best single day.",
          ],
        },
        {
          p: "Say you scored 640 in Math in March and 610 in Reading and Writing in May, with a total of 1200 both times. Texas Tech counts a 1250. Texas State counts a 1200, so for a place there you’d want both sections to go well on the same day.",
        },
      ],
    },
    {
      id: "placement-test",
      title: "The score that skips the placement test",
      blocks: [
        {
          p: "Public colleges in Texas check whether new students are ready for college classes, often with a placement test called the TSI Assessment. A [480 in Reading and Writing](https://www.txst.edu/tsi/exemptions.html) lets you skip the reading and writing part, and a 530 in Math lets you skip the math part. The score has to be less than five years old.",
        },
      ],
    },
    {
      id: "when",
      title: "When to take it",
      blocks: [
        { nextDates: 3 },
        {
          p: "**If you’re a junior,** a spring test leaves you the summer to improve. In 2026, UT Austin’s early deadline was October 15, and the last day for both UT Austin and Texas A&M was December 1. UT Austin needs your score to arrive by its deadline.",
        },
        {
          p: "**If you’re a senior,** there’s still time. UT San Antonio takes applications for fall 2027 until June 1, and a higher score can still raise your Texas Tech scholarship until April 1.",
        },
      ],
    },
    {
      id: "where-you-stand",
      title: "Find out where you stand",
      blocks: [
        {
          p: "A full practice test gives you a score out of 1600 and shows which skills cost you the most points. Then you can look for your score in the tables above.",
        },
        { test: "Take a free practice test" },
      ],
    },
  ],
  sources: [
    ["Texas Tech", "https://www.depts.ttu.edu/admissions/apply/status/first_freshmen/"],
    ["UT San Antonio", "https://future.utsa.edu/freshman/admissions/"],
    ["UT Arlington", "https://www.uta.edu/admissions/apply/freshmen"],
    [
      "Texas State",
      "https://www.admissions.txst.edu/future-students/freshman/admission-requirements.html",
    ],
    [
      "Houston",
      "https://www.uh.edu/undergraduate-admissions/apply/incoming-freshman/freshman-admissions-process/",
    ],
    ["North Texas", "https://www.unt.edu/admissions/freshman/admission-requirements.html"],
    [
      "UT Austin",
      "https://catalog.utexas.edu/general-information/admission/undergraduate-admission/",
    ],
    ["Texas A&M", "https://abpa.tamu.edu/accountability-rankings/common-data-set.html"],
  ],
};

/** Its share picture (search/share.ts). */
export const TEXAS_CARD: Omit<ShareCard, "title"> = {
  note: "SAT scores that guarantee admission at public universities in Texas",
  rows: [
    { name: "Texas Tech", about: "In the second quarter of your class", score: "1240" },
    { name: "Houston", about: "At any class rank", score: "1250" },
    { name: "North Texas", about: "At any class rank", score: "1100" },
  ],
};
