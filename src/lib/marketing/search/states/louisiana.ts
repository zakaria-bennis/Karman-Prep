// Louisiana's article (/sat-scores/louisiana; founder, 2026-12-28: "Build Louisiana"). Research, with each source:
// docs/search/states/louisiana.md. New each year: the state's guide (August), what TOPS pays at each university
// (summer), the universities' own awards (fall).
import type { ShareCard } from "../share";
import type { StateArticle } from "./article";

const LSU = { name: "LSU", logo: "lsu" };
const LAFAYETTE = { name: "UL Lafayette", logo: "ullafayette" };
const TECH = { name: "Louisiana Tech", logo: "latech" };

export const LOUISIANA: StateArticle = {
  slug: "louisiana",
  name: "Louisiana",
  written: "2026-12-28",
  updated: "2026-12-28",
  checked: "December 2026",
  title: "What SAT score do you need for TOPS? | Karman Prep",
  description:
    "The SAT score for each TOPS award, what it pays at LSU, UL Lafayette and Louisiana Tech, and why the March test of senior year matters so much.",
  headline: "What SAT score do you need for TOPS?",
  lead: "TOPS is Louisiana’s scholarship for residents who stay in the state for college. It starts at a 1030 on the SAT with a 2.5 GPA. The highest award, TOPS Excellence, starts at a 1390 with a 3.5, and it pays several thousand dollars more a year than the one below it.",
  opening: [
    {
      p: "Two rules catch many students. The score has to come from one test day, and when you earn it changes how long TOPS pays.",
    },
  ],
  sections: [
    {
      id: "scores",
      title: "The score for each award",
      blocks: [
        {
          p: "You need both the score and the GPA. The GPA only counts the high school courses in the TOPS core, so it may differ from the one on your report card.",
        },
        {
          table: {
            about: "The SAT score and core GPA for each TOPS award",
            columns: ["Award", "SAT score", "Core GPA"],
            key: 0,
            rows: [
              { school: { name: "TOPS Opportunity" }, cells: ["1030", "2.5"] },
              { school: { name: "TOPS Performance" }, cells: ["1130", "3.25"] },
              { school: { name: "TOPS Honors" }, cells: ["1260", "3.5"] },
              { school: { name: "TOPS Excellence" }, cells: ["1390", "3.5"] },
            ],
          },
        },
        {
          fine: "For the class of 2027. The state can change the score for TOPS Opportunity each year. TOPS Tech, for technical and two-year programs, starts at a 920.",
        },
        {
          p: "**Aim for 1400 if you want TOPS Excellence.** The state’s guide from August 2026 says 1390, but [an older page of questions and answers](https://losfa.laregents.edu/wp-content/uploads/2026/07/ACT-and-SAT-questions.pdf) says 1400. A 1400 is enough by both.",
        },
      ],
    },
    {
      id: "what-it-pays",
      title: "What TOPS pays",
      blocks: [
        {
          p: "The amount depends on your award and on your university. This is one full year.",
        },
        {
          table: {
            about: "What TOPS pays for one year at three universities",
            columns: ["University", "Opportunity", "Honors", "Excellence"],
            key: 2,
            rows: [
              { school: LSU, cells: ["$7,462", "$8,262", "$12,000"] },
              { school: LAFAYETTE, cells: ["$5,407", "$6,207", "$11,146"] },
              { school: TECH, cells: ["$5,553", "$6,353", "$10,734"] },
            ],
          },
        },
        {
          fine: "UL Lafayette and Louisiana Tech: the 2026 to 2027 school year. LSU doesn’t name a year. TOPS Performance pays $400 a year more than TOPS Opportunity at all three.",
        },
        {
          p: "Look at the last two columns. TOPS Honors and TOPS Excellence ask for the same GPA, so only the score separates them. At LSU, going from a 1260 to a 1390 is worth $3,738 more each year. At UL Lafayette it’s $4,939.",
        },
        {
          p: "To keep your award, you need 24 credit hours a year. TOPS Performance, Honors and Excellence also ask for a 3.0 GPA in college.",
        },
      ],
    },
    {
      id: "one-day",
      title: "One test day decides",
      blocks: [
        {
          p: "TOPS doesn’t add up your best sections from different days. It takes your highest total from one test.",
        },
        {
          p: "Say you scored 540 in Math and 560 in Reading and Writing in the fall, then 600 in Math and 500 in Reading and Writing in the spring. Both days add up to 1100, so TOPS counts an 1100. That’s TOPS Opportunity. Your best sections would make 1160, enough for TOPS Performance, but only if they come on the same day.",
        },
        {
          p: "LSU does it the other way. For admission and its own scholarships, [it combines your best sections](https://www.lsu.edu/admissions/apply/freshman.php). So for TOPS, get both sections ready for the same morning.",
        },
      ],
    },
    {
      id: "when",
      title: "Why the March test matters",
      blocks: [
        {
          p: "TOPS pays for eight semesters if you have your score by the ACT’s April test date in senior year. For the SAT, that makes March the last test that counts in full.",
        },
        {
          p: "A score from May or June still counts, but TOPS then pays for seven semesters. There’s a catch if you already have an award. When a late score brings a higher one, [the state makes you take it](https://losfa.laregents.edu/wp-content/uploads/2026/07/ACT-and-SAT-questions.pdf), and you lose the semester.",
        },
        {
          p: "Here is what that does at LSU. TOPS Opportunity pays about $29,900 over eight semesters. If a June score moves you up to TOPS Performance, you get about $27,500 over seven. Moving up to TOPS Excellence is different, because seven semesters of it pay $42,000.",
        },
        {
          list: [
            "**If you’re a junior,** take the SAT this spring and again in the fall. You’ll still have March of senior year if you need it.",
            "**If you’re a senior without an award,** any test through June can still earn you one.",
            "**If you’re a senior with an award,** March is the day to move up. After that, TOPS Excellence is the one worth trying for, if your GPA is a 3.5 or higher.",
          ],
        },
        { nextDates: 3 },
        {
          p: "When you register, add code 9019 so the state gets your score. You also have to send the FAFSA or the state’s own TOPS application.",
        },
      ],
    },
    {
      id: "more-money",
      title: "What universities add",
      blocks: [
        {
          p: "Some universities have scholarships of their own that go by your score. Both of these ask for at least a 3.0 GPA.",
        },
        {
          list: [
            "[UL Lafayette](https://louisiana.edu/scholarship/prospective-students/freshman-scholarships): $10,000 over four years from an 1130, $24,000 from a 1300 and $40,000 from a 1420. The two larger ones include money for housing. You need the score by February 1 of senior year.",
            "[Louisiana Tech](https://www.latech.edu/admissions/scholarships/freshman-scholarships.php): $2,000 a year from an 1130, $4,000 from a 1260, $6,000 from a 1390 and $9,000 from a 1450. The deadline is January 15 of senior year.",
          ],
        },
        {
          p: "These deadlines come before the March test, so a good score in the fall can help you twice. Ask each university how its scholarship works together with TOPS.",
        },
      ],
    },
    {
      id: "lsu",
      title: "Getting into LSU",
      blocks: [
        {
          p: "LSU asks for an SAT or ACT score if your weighted GPA is under a 3.5. It has no minimum score. Among admitted students who sent one, the middle half scored from 1170 to 1350.",
        },
        {
          p: "Its Ogden Honors College [suggests a 1360](https://www.lsu.edu/honors/student-info/ohc-admissions.php), with 670 in Reading and Writing, and a 3.5 GPA. That’s close to the score for TOPS Excellence, so one goal can cover both.",
        },
      ],
    },
    {
      id: "where-you-stand",
      title: "Find out where you stand",
      blocks: [
        {
          p: "A full practice test gives you a score out of 1600 from a single sitting, the same way TOPS counts it. You’ll also see which skills cost you the most points.",
        },
        { test: "Take a free practice test" },
      ],
    },
  ],
  sources: [
    [
      "the state’s TOPS guide",
      "https://resources.finalsite.net/images/v1787748579/stpsborg/vksvkzkxhwhuii8iklrw/TOPSGuide26-27.pdf",
    ],
    [
      "the state’s score page",
      "https://losfa.laregents.edu/going-to-college/act-sat-clt-information/",
    ],
    ["LSU", "https://www.lsu.edu/financialaid/scholarships/tops.php"],
    [
      "UL Lafayette",
      "https://louisiana.edu/documents/2026-2027-estimated-semester-costs-worksheet-4-payments",
    ],
    [
      "Louisiana Tech",
      "https://www.latech.edu/student-life/financial-aid/remaining-eligible/tops-eligibility.php",
    ],
  ],
};

/** Its share picture (search/share.ts). */
export const LOUISIANA_CARD: Omit<ShareCard, "title"> = {
  note: "SAT scores for Louisiana's TOPS awards, class of 2027",
  rows: [
    { name: "TOPS Opportunity", about: "With a 2.5 GPA in the core courses", score: "1030" },
    { name: "TOPS Honors", about: "With a 3.5 GPA in the core courses", score: "1260" },
    { name: "TOPS Excellence", about: "With a 3.5 GPA in the core courses", score: "1390" },
  ],
};
