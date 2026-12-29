// Florida's article (/sat-scores/florida). Research, with each source: docs/search/states/florida.md. New each year:
// the Bright Futures scores (August), the universities' admitted classes (July to September) and the class years.
import type { ShareCard } from "../share";
import type { StateArticle } from "./article";

const STATE = "https://www.floridastudentfinancialaidsg.org/pdf";
const UF_RATES =
  "https://www.sfa.ufl.edu/types-of-aid/florida-bright-futures/florida-bright-futures-program-details/";

export const FLORIDA: StateArticle = {
  slug: "florida",
  name: "Florida",
  written: "2026-12-29",
  updated: "2026-12-29",
  checked: "December 2026",
  title: "What SAT score do you need for Bright Futures? | Karman Prep",
  description:
    "The Bright Futures SAT scores for the classes of 2027 and 2028, what each award pays, why a summer test still counts, and scores at seven universities.",
  headline: "What SAT score do you need for Bright Futures?",
  lead: "If you graduate in 2027, a 1190 on the SAT is the score for the Medallion award, which pays 75% of tuition and fees at a public university in Florida. A 1330 is the score for the Academic award, which pays all of it. For the class of 2028, both scores go up.",
  opening: [
    {
      p: "You also need the grades and some volunteer or work hours. The part many students miss is the calendar: Florida still counts a test you take in the summer after graduation.",
    },
  ],
  sections: [
    {
      id: "scores",
      title: "The score for your class",
      blocks: [
        {
          table: {
            about:
              "The SAT score and weighted GPA for each Bright Futures award, by graduating class",
            columns: ["Award", "Class of 2027", "Class of 2028", "Weighted GPA"],
            key: 0,
            rows: [
              { school: { name: "Medallion Scholars" }, cells: ["1190", "1200", "3.0"] },
              { school: { name: "Academic Scholars" }, cells: ["1330", "1350", "3.5"] },
            ],
          },
        },
        {
          fine: "The GPA counts 16 college prep courses, so it may differ from the one on your report card. Florida doesn’t round it up. You must be a Florida resident and a U.S. citizen or eligible noncitizen.",
        },
        {
          p: "Florida builds your score from your best sections. If your best Math came in March and your best Reading and Writing in May, the state adds those two together. You can take the SAT as many times as you like.",
        },
      ],
    },
    {
      id: "what-it-pays",
      title: "What 140 more points are worth",
      blocks: [
        {
          p: `The University of Florida lists what each award pays there: [$160.90 a credit](${UF_RATES}) for Medallion Scholars and $214.54 for Academic Scholars. A year of 30 credits comes to about $4,800 or about $6,400.`,
        },
        {
          p: "Bright Futures can pay for up to 120 credits. At those rates, that’s about $19,300 with the Medallion award and about $25,700 with the Academic award.",
        },
        {
          p: "**You can’t move up once you’re in college.** A student who earns the Medallion award in high school can’t renew as an Academic Scholar later, even with perfect college grades. If your GPA is a 3.5 or higher and your score is under the Academic line, the time to raise it is before the last test that counts.",
        },
        {
          p: "It can go the other way. Academic Scholars need a 3.0 GPA in college to keep the award. Between a 2.75 and a 2.99, they drop to Medallion, which asks for a 2.75.",
        },
        {
          p: "There’s one place where the two awards pay the same. In an associate degree program at a Florida College System school, the Medallion award covers 100% of tuition and fees too.",
        },
      ],
    },
    {
      id: "summer",
      title: "The summer after graduation still counts",
      blocks: [
        {
          p: "The state accepts any SAT you take on or before August 31 of the year you graduate. So a senior who finishes in May a few points short still has the June test, and the August one too when it falls before the 31st.",
        },
        {
          p: "Say you graduate in 2027 with a 1310 and a 3.6 weighted GPA. You have the Medallion award. Twenty more points that summer would make you an Academic Scholar before your first class.",
        },
        { nextDates: 4 },
        {
          p: "**Apply before you have the score.** The Florida Financial Aid Application for the class of 2027 closes on August 31, 2027. The state tells students to send it early, even if they haven’t met every requirement. Without it there’s no award, whatever your score is.",
        },
      ],
    },
    {
      id: "hours",
      title: "A job can count for your hours",
      blocks: [
        {
          p: "The hours have to be done by the time you graduate, so they can’t wait for summer the way the SAT can.",
        },
        {
          list: [
            "**Medallion Scholars:** 75 hours of volunteer service, or 100 hours of paid work.",
            "**Academic Scholars:** 100 hours of either one.",
            "**A mix:** volunteer and paid hours can be added together if they come to 100.",
          ],
        },
        {
          p: "Your school or district approves the hours, so ask your counselor what paperwork it wants before you start.",
        },
      ],
    },
    {
      id: "universities",
      title: "Your score at seven universities",
      blocks: [
        {
          p: "Each range is the middle half of the students a university admitted for 2026. A quarter scored below it and a quarter above.",
        },
        {
          table: {
            about:
              "The middle half of SAT scores and GPAs of students admitted to seven Florida universities for 2026",
            columns: ["University", "SAT score", "GPA"],
            key: 0,
            rows: [
              {
                school: { name: "University of Florida", logo: "florida" },
                cells: ["1420 to 1520", "4.5 to 4.7"],
              },
              {
                school: { name: "Florida State", logo: "fsu" },
                cells: ["1380 to 1480", "4.3 to 4.6"],
              },
              { school: { name: "Central Florida" }, cells: ["1310 to 1420", "4.11 to 4.57"] },
              {
                school: { name: "South Florida", logo: "usf" },
                cells: ["1290 to 1420", "4.13 to 4.58"],
              },
              {
                school: { name: "Florida International", logo: "fiu" },
                cells: ["1250 to 1380", "4.10 to 4.70"],
              },
              { school: { name: "North Florida" }, cells: ["1090 to 1280", "3.96 to 4.51"] },
              {
                school: { name: "Florida Atlantic", logo: "fau" },
                cells: ["1090 to 1270", "3.66 to 4.29"],
              },
            ],
          },
        },
        {
          fine: "Fall 2026 where the university names a term. Each one figures the GPA its own way, so compare yours with care.",
        },
        {
          p: "Put the two tables side by side. A 1330 pays full tuition and fees, and it’s inside the range at Central Florida, South Florida and Florida International. It’s below the range at the University of Florida and Florida State, so for those two, keep going after you reach the scholarship.",
        },
      ],
    },
    {
      id: "where-you-stand",
      title: "Find out where you stand",
      blocks: [
        {
          p: "Take a full practice test and compare your score with the line for your class. You’ll also see which skills would bring you the most points before the next test.",
        },
        { test: "Take a free practice test" },
      ],
    },
  ],
  sources: [
    ["the state’s score chart", `${STATE}/fas-fms.pdf`],
    ["its Bright Futures handbook", `${STATE}/bfhandbookchapter1.pdf`],
    ["what each award pays", `${STATE}/bfhandbookchapter2.pdf`],
    ["the rules for keeping it", `${STATE}/bfhandbookchapter3.pdf`],
    ["Florida", "https://admissions.ufl.edu/apply/freshman/our-decision-process"],
    ["Florida State", "https://admissions.fsu.edu/first-year/wwlf"],
    ["Central Florida", "https://www.ucf.edu/admissions/undergraduate/freshman/"],
    [
      "South Florida",
      "https://www.usf.edu/admissions/freshmen/admission-information/academic-requirements.aspx",
    ],
    [
      "Florida International",
      "https://admissions.fiu.edu/admission-standards/freshman-pathways/index.html",
    ],
    ["North Florida", "https://www.unf.edu/admissions/freshman.html"],
    [
      "Florida Atlantic",
      "https://www.fau.edu/admissions/freshmen/how-to-apply/admissions-requirements/",
    ],
  ],
};

/** Its share picture (search/share.ts). */
export const FLORIDA_CARD: Omit<ShareCard, "title"> = {
  note: "SAT scores for Florida's Bright Futures awards",
  rows: [
    { name: "Medallion Scholars", about: "Class of 2027, with a 3.0 weighted GPA", score: "1190" },
    { name: "Academic Scholars", about: "Class of 2027, with a 3.5 weighted GPA", score: "1330" },
    { name: "Academic Scholars", about: "Class of 2028, with a 3.5 weighted GPA", score: "1350" },
  ],
};
