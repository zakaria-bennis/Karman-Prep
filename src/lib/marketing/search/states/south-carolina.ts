// South Carolina's article (/sat-scores/south-carolina). Research, with each source:
// docs/search/states/south-carolina.md. New each year: the Palmetto Fellows dates (July), the state's sheet for
// counselors (August), the universities' classes and the class year.
import type { ShareCard } from "../share";
import type { StateArticle } from "./article";

const CHE = "https://che.sc.gov/sites/che/files/Documents";
const ADMISSIONS = "https://sc.edu/about/offices_and_divisions/undergraduate_admissions";
const USC = { name: "South Carolina, residents", logo: "southcarolina" };

export const SOUTH_CAROLINA: StateArticle = {
  slug: "south-carolina",
  name: "South Carolina",
  written: "2026-12-29",
  updated: "2026-12-29",
  checked: "December 2026",
  title: "SAT scores for LIFE and Palmetto Fellows | Karman Prep",
  description:
    "The SAT score, GPA and class rank for South Carolina’s LIFE and Palmetto Fellows scholarships, what each pays over four years, and the last test that counts.",
  headline: "1100, 1200 or 1400: which SAT score do you need in South Carolina?",
  lead: "It depends on your grades and your class rank. South Carolina’s scholarships let a strong SAT score make up for a rank you don’t have. An 1100 can get you LIFE, worth up to $20,000 over four years. A 1200 or a 1400 can get you Palmetto Fellows, worth up to $29,200.",
  opening: [
    {
      p: "You can only have one of them at a time, so it helps to know which one is within reach and what it still asks of you.",
    },
  ],
  sections: [
    {
      id: "requirements",
      title: "Find your row",
      blocks: [
        {
          table: {
            about: "What LIFE and Palmetto Fellows ask for",
            columns: ["Scholarship", "SAT score", "GPA", "Class rank"],
            key: 0,
            rows: [
              { school: { name: "LIFE, any two of these" }, cells: ["1100", "3.0", "Top 30%"] },
              {
                school: { name: "Palmetto Fellows, all three" },
                cells: ["1200", "3.5", "Top 6%"],
              },
              {
                school: { name: "Palmetto Fellows, without rank" },
                cells: ["1400", "4.0", "Any"],
              },
            ],
          },
        },
        {
          fine: "For South Carolina residents going to a four-year college in the state. The GPA is the one your school figures on the state’s uniform grading scale. At a two-year college, LIFE goes by the GPA alone.",
        },
        {
          list: [
            "**You have a 3.0 but you’re outside the top 30%.** Aim for 1100. It’s your second of the two for LIFE.",
            "**You have a 3.5 and you’re in the top 6%.** Aim for 1200. The score is all that’s left for Palmetto Fellows.",
            "**You have a 4.0 but you’re outside the top 6%, or your school doesn’t rank.** Aim for 1400, and your rank stops mattering.",
          ],
        },
      ],
    },
    {
      id: "four-years",
      title: "What each one pays over four years",
      blocks: [
        {
          table: {
            about: "The most each South Carolina scholarship pays, by year",
            columns: ["Scholarship", "First year", "Each year after", "Four years"],
            key: 2,
            rows: [
              { school: { name: "HOPE" }, cells: ["$2,800", "Nothing", "$2,800"] },
              { school: { name: "LIFE" }, cells: ["$5,000", "$5,000", "$20,000"] },
              { school: { name: "Palmetto Fellows" }, cells: ["$6,700", "$7,500", "$29,200"] },
            ],
          },
        },
        {
          p: "HOPE is for students with a 3.0 who don’t qualify for the other two. It lasts one year. That makes the first step the biggest one: with a 3.0 and no top 30% rank, reaching 1100 turns $2,800 into as much as $20,000.",
        },
        {
          p: "Some majors pay more. In approved programs in science, technology, engineering, math, accounting and education, LIFE and Palmetto Fellows can add up to $2,500 a year, starting in your second year. Science, math and accounting students first need 14 credits of approved math and science. Education students agree to teach in a South Carolina district for one year for each year they take the money.",
        },
      ],
    },
    {
      id: "rounding",
      title: "One student can make the difference",
      blocks: [
        {
          p: "The state is exact about grades. A 3.49 is not a 3.5, and a 2.99 is not a 3.0. Rank works in two different ways, and both are worth knowing if you’re close.",
        },
        {
          list: [
            "**For Palmetto Fellows, the count rounds up.** In a class of 185, 6% is 11.1 students, so the top 12 qualify.",
            "**For LIFE, it doesn’t.** Being 13th in a class of 43 is 30.23%, and the state says that isn’t the top 30%.",
          ],
        },
        {
          p: "Your SAT score is easier to move than your rank, because it doesn’t depend on anyone else. Both scholarships add your best Reading and Writing to your best Math, even from different test days, so a second test can only help.",
        },
      ],
    },
    {
      id: "dates",
      title: "LIFE finds you, Palmetto Fellows doesn’t",
      blocks: [
        {
          p: "For LIFE, your college checks your final records and tells you. For Palmetto Fellows, you apply to the state online, and there are two chances for the class of 2027.",
        },
        {
          list: [
            "**The early application** closes on May 1, 2027. It uses your grades through junior year, and the March SAT is the last one it takes.",
            "**The late application** runs from June 1 to July 15, 2027. It uses your final grades, and the June SAT is the last one it takes.",
          ],
        },
        {
          p: "Have your scores sent straight to the state with code 4313. They have to arrive by July 15, 2027, so order them as soon as you see them.",
        },
        { nextDates: 3 },
      ],
    },
    {
      id: "universities",
      title: "Where these scores stand on campus",
      blocks: [
        {
          p: "The score for a scholarship and the score that’s typical at a university are different numbers. This is the middle half of each group.",
        },
        {
          table: {
            about: "The middle half of SAT scores at three South Carolina universities",
            columns: ["University", "SAT score"],
            key: 0,
            rows: [
              { school: USC, cells: ["1170 to 1340"] },
              {
                school: { name: "South Carolina, Capstone Scholars", logo: "southcarolina" },
                cells: ["1260 to 1410"],
              },
              {
                school: { name: "South Carolina, Honors College", logo: "southcarolina" },
                cells: ["1410 to 1500"],
              },
              { school: { name: "Clemson", logo: "clemson" }, cells: ["1250 to 1390"] },
              { school: { name: "College of Charleston" }, cells: ["1170 to 1320"] },
            ],
          },
        },
        {
          fine: "South Carolina counts admitted students. Clemson gives its 2026 first-year profile. Charleston counts the first-year students of fall 2026 who sent an SAT score, 14% of the class.",
        },
        {
          p: `If you become a Palmetto Fellow, there’s one more number. The University of South Carolina adds [$1,000 a year](${ADMISSIONS}/tuition_scholarships/sc_residents/) for Palmetto Fellows with a 1450 or higher.`,
        },
      ],
    },
    {
      id: "keeping-it",
      title: "How to keep it in college",
      blocks: [
        {
          p: "Both ask for a 3.0 GPA and 30 credits a year. The credits you bring from high school are treated differently. AP and dual enrollment can count toward the 30 for LIFE, but not for Palmetto Fellows.",
        },
      ],
    },
    {
      id: "where-you-stand",
      title: "Find out where you stand",
      blocks: [
        {
          p: "You already know your GPA, and your counselor knows your rank. A full practice test gives you the third number, and shows which skills to work on to raise it.",
        },
        { test: "Take a free practice test" },
      ],
    },
  ],
  sources: [
    [
      "the state’s sheet for counselors",
      `${CHE}/Counselors%20Page/09232026/2026-27%20HS%20Counselor%20Quick%20Reference%20Scholarship%20Sheet.pdf`,
    ],
    [
      "the Palmetto Fellows rules",
      `${CHE}/Students%2C%20Families%2C%20Military/Scholarships/5405_Palmetto%20Fellows%20Regulation_May%202026.pdf`,
    ],
    [
      "the Palmetto Fellows dates",
      `${CHE}/Counselors%20Page/PFS%202026-27_Application_Timeline.pdf`,
    ],
    [
      "the LIFE rules",
      `${CHE}/Students%2C%20Families%2C%20Military/Scholarships/5321_LIFE%20Scholarship%20Program%202025_KH.pdf`,
    ],
    ["the University of South Carolina", `${ADMISSIONS}/requirements/for_freshmen/index.php`],
    [
      "Clemson",
      "https://www.clemson.edu/admissions/undergraduate-admissions/discover/statistics.html",
    ],
    [
      "the College of Charleston",
      "https://charleston.edu/institutional-research/files/documents/common-data/freshmen-admission.pdf",
    ],
  ],
};

/** Its share picture (search/share.ts). */
export const SOUTH_CAROLINA_CARD: Omit<ShareCard, "title"> = {
  note: "SAT scores for South Carolina's scholarships, and the most each pays over four years",
  rows: [
    { name: "LIFE", about: "Up to $20,000, with a 3.0 GPA", score: "1100" },
    {
      name: "Palmetto Fellows",
      about: "Up to $29,200, with a 3.5 GPA and the top 6%",
      score: "1200",
    },
    { name: "Palmetto Fellows", about: "Up to $29,200, with a 4.0 GPA, any rank", score: "1400" },
  ],
};
