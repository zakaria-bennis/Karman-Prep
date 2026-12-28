// Georgia's article (/sat-scores/georgia; founder, 2026-12-27: "Yes, build this"). Research, with each source:
// docs/search/states/georgia.md. New each year: the University System's lowest scores (July), UGA's and Georgia
// College's admitted students (spring), Georgia Tech's Common Data Set (June), and what each scholarship pays (July).
import type { ShareCard } from "../share";
import type { StateArticle } from "./article";

const HOPE =
  "https://www.gafutures.org/hope-state-aid-programs/hope-zell-miller-scholarships/zell-miller-scholarship/initial-academic-eligibility/";
const LOWEST =
  "https://pxl-usgedu.terminalfour.net/prod01/channel_4/media/usg/student-affairs/documents/high-school/admissions/USG-FR-Admission-Requirements.pdf";

const TECH = { name: "Georgia Tech", logo: "gatech" };
const UGA = { name: "University of Georgia", logo: "uga" };
const STATE = { name: "Georgia State", logo: "gsu" };
const KENNESAW = { name: "Kennesaw State", logo: "kennesaw" };
const SOUTHERN = { name: "Georgia Southern", logo: "georgiasouthern" };

export const GEORGIA: StateArticle = {
  slug: "georgia",
  name: "Georgia",
  written: "2026-12-27",
  updated: "2026-12-27",
  checked: "December 2026",
  title: "What SAT score do you need in Georgia? | Karman Prep",
  description:
    "SAT scores and GPAs for UGA, Georgia Tech, Georgia State and four more, how your GPA changes the score you need, and what HOPE and Zell Miller pay.",
  headline: "What SAT score do you need in Georgia?",
  lead: "Seven of Georgia’s public universities ask every applicant for a test score such as the SAT. A good score depends on which one you have in mind. A few consider students from a 920. At the University of Georgia, three in four admitted students scored 1360 or higher.",
  opening: [
    {
      p: "Here is what each one looks for, how your GPA changes the score you need, and what the state’s two scholarships pay.",
    },
  ],
  sections: [
    {
      id: "uga-georgia-tech",
      title: "UGA, Georgia Tech and Georgia College",
      blocks: [
        {
          p: "These three publish the middle half of their students’ scores. A quarter of the students scored below that range, and a quarter scored above it.",
        },
        {
          table: {
            about: "Scores and GPAs at Georgia Tech, UGA and Georgia College",
            columns: ["University", "SAT, middle half", "High school GPA"],
            key: 0,
            rows: [
              { school: TECH, cells: ["1370 to 1530", "4.17"] },
              { school: UGA, cells: ["1360 to 1500", "4.13 to 4.40"] },
              { school: { name: "Georgia College" }, cells: ["1110 to 1270", "3.50 to 3.93"] },
            ],
          },
        },
        {
          fine: "UGA and Georgia College: students admitted for fall 2026. Georgia Tech: students who enrolled in fall 2025. The GPAs are the middle half too, except Georgia Tech’s, which is the average. UGA’s counts core classes only and can go above 4.0.",
        },
        {
          p: "If UGA is your goal, 1360 is a good first target and 1430 puts you near the middle. For its Honors College, the middle half scored from 1510 to 1550.",
        },
        {
          p: "For Georgia Tech, pay special attention to Math. The middle half of its students scored from 700 to 790 in that section alone.",
        },
        {
          p: "The score is only part of it. UGA’s admitted students also took 9 to 14 AP, IB or dual enrollment courses during high school.",
        },
      ],
    },
    {
      id: "lowest-scores",
      title: "Kennesaw State, Georgia State, Augusta and Georgia Southern",
      blocks: [
        {
          p: `These four publish [the lowest numbers they consider](${LOWEST}), and you need all three in the row. The Freshman Index is your GPA and SAT score combined into one number, explained below.`,
        },
        {
          table: {
            about: "The lowest SAT score, GPA and Freshman Index at four universities",
            columns: ["University", "Lowest SAT", "Lowest GPA", "Freshman Index"],
            key: 0,
            rows: [
              { school: KENNESAW, cells: ["990", "3.0", "2200"] },
              { school: STATE, cells: ["920", "2.75", "2500"] },
              {
                school: { name: "Augusta University", logo: "augusta" },
                cells: ["920", "3.0", "2500"],
              },
              { school: SOUTHERN, cells: ["920", "2.5", "2090"] },
            ],
          },
        },
        {
          fine: "For students who start between fall 2027 and summer 2028. Reading and Writing has to be at least 480 and Math at least 440. At Kennesaw State, it’s 500 and 490. Georgia State’s numbers are for its Atlanta campus. Georgia Southern’s are for Statesboro and Armstrong.",
        },
        {
          p: "Meeting the minimum lets the university consider you. It doesn’t mean you’re admitted, so a score above it helps.",
        },
      ],
    },
    {
      id: "freshman-index",
      title: "How your GPA changes the score you need",
      blocks: [
        {
          p: "The Freshman Index is 500 times your GPA, plus 1.06 times your SAT score, minus 74.",
        },
        {
          p: "Take Georgia State, which asks for a 2500. With a 3.0 GPA, you need a 1020. With a 2.75, you need an 1140. That’s why two friends applying to the same university can need different scores.",
        },
        {
          p: "It also means a higher score can make up for a lower GPA. Every 100 points on the SAT count about as much as 0.2 on your GPA. The GPA here only includes the 17 courses the state requires, such as English, math and science, so it may differ from the one on your report card.",
        },
      ],
    },
    {
      id: "hope-zell-miller",
      title: "HOPE and Zell Miller",
      blocks: [
        {
          p: "Georgia has two scholarships for residents who go to college in the state. HOPE goes by your grades and starts at a 3.0 GPA. Zell Miller asks for a 3.7 GPA and a 1200 on the SAT.",
        },
        {
          p: "This is what each one pays per semester in the 2026 to 2027 school year, for a student taking 15 credit hours.",
        },
        {
          table: {
            about: "What HOPE and Zell Miller pay per semester at five universities",
            columns: ["University", "HOPE", "Zell Miller"],
            key: 1,
            rows: [
              { school: TECH, cells: ["$5,256", "$5,309"] },
              { school: UGA, cells: ["$5,017", "$5,067"] },
              { school: STATE, cells: ["$4,590", "$4,635"] },
              { school: KENNESAW, cells: ["$2,850", "$2,880"] },
              { school: SOUTHERN, cells: ["$2,805", "$2,835"] },
            ],
          },
        },
        {
          p: "At 15 hours, the two are close. At UGA and Georgia Tech, the difference grows if you take fewer. At UGA with 12 hours, HOPE pays $4,014 and Zell Miller still pays $5,067.",
        },
        { p: `Zell Miller has [three rules](${HOPE}) that catch people out:` },
        {
          list: [
            "**The 1200 has to come from one test day.** Your best sections from two different days don’t add up here.",
            "**It has to be a national SAT, taken by graduation.** If your school gives the SAT during class, ask your counselor whether that one counts.",
            "**You keep it with a 3.3 GPA in college.** If you drop below that but stay at a 3.0, you can move to HOPE.",
          ],
        },
      ],
    },
    {
      id: "more-than-once",
      title: "If you take the SAT more than once",
      blocks: [
        {
          p: "[Georgia Tech](https://admission.gatech.edu/first-year/standardized-tests) and Georgia College use your highest Reading and Writing score and your highest Math score, even when they come from different days. If one section went well, you can spend the next few weeks on the other one.",
        },
        {
          p: "That’s different from Zell Miller, which looks at one day at a time. Say your best Math score is a 620 from March and your best Reading and Writing score is a 600 from May. Georgia College counts that as a 1220. For Zell Miller, one of those two days has to reach 1200 by itself.",
        },
      ],
    },
    {
      id: "when",
      title: "When to take it",
      blocks: [
        { nextDates: 3 },
        {
          p: "**If you’re a junior,** a spring test leaves you the summer to improve before you apply. UGA and Georgia Tech both had an early action deadline of October 15 in 2026, so plan to have your score by early October.",
        },
        {
          p: "**If you’re a senior,** a 1200 still counts for Zell Miller as long as you take the test before you graduate.",
        },
      ],
    },
    {
      id: "where-you-stand",
      title: "Find out where you stand",
      blocks: [
        {
          p: "A full practice test gives you a score out of 1600 and shows which skills cost you the most points. You can compare it with the numbers on this page.",
        },
        { test: "Take a free practice test" },
      ],
    },
  ],
  sources: [
    [
      "the University System of Georgia",
      "https://www.usg.edu/student-affairs/prospective-students/freshman-index-requirements/",
    ],
    [
      "the Georgia Student Finance Commission",
      "https://apps.gsfc.org/SecureNextGen/dsp_award_amounts.cfm",
    ],
    ["UGA", "https://admissions.uga.edu/apply/first-year-applicants/admissions-stats/"],
    [
      "Georgia Tech",
      "https://irp.gatech.edu/sites/default/files/CDS/CDS_2025-2026_FINAL_R4_03JUN2026.pdf",
    ],
    ["Georgia College", "https://www.gcsu.edu/admissions/satact-test-information"],
  ],
};

/** Its share picture: three of the scores. */
export const GEORGIA_CARD: Omit<ShareCard, "title"> = {
  note: "SAT scores at three of Georgia's universities",
  rows: [
    {
      name: "Georgia Tech",
      about: "Where the middle half of its students starts",
      score: "1370",
    },
    {
      name: "University of Georgia",
      about: "Where the middle half of admitted students starts",
      score: "1360",
    },
    { name: "Georgia State", about: "The lowest score it considers", score: "920" },
  ],
};
