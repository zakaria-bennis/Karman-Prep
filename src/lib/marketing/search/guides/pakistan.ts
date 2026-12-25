// Getting into a U.S. university from Pakistan. Sources and confidence: docs/search/guides/pakistan.md and
// docs/search/guides/acceptance.md.
import {
  ACTIVITIES,
  AFTER_YES,
  AGENTS,
  AID_PAPERS,
  ANY_OFFICIAL,
  APPLYING,
  APPLY_SOON,
  ASK_FOR_AID,
  CAMBRIDGE,
  CHANCES_TABLE,
  CHECK_THE_COLLEGE,
  CLOSING,
  CORNELL_STUDY,
  CSS_PROFILE,
  DEPOSIT,
  ENGLISH_YEARS,
  FEE_WAIVER,
  FOUR_YEARS,
  FREE_TO_APPLY,
  FULL_NEED,
  HARVARD_GRADES,
  KARMAN_TEST,
  LATE,
  LATE_UNTIL,
  NEED,
  NEED_LISTS,
  NEXT_TEST,
  NO_GPA,
  NOT_YOUR_WORK,
  REFUSALS,
  SAME_MONEY,
  SAT_REQUIRED,
  SOCIAL_MEDIA,
  STILL_OPEN,
  TRAVEL_BAN,
  TWO_TEACHERS,
  UC,
  UC_COST,
  UC_NO_SAT,
  UCAS,
  VISA_FEES,
  WASHINGTON_AND_LEE,
  YOUR_MIDNIGHT,
  scoreAwards,
} from "./shared";
import type { Guide } from "./types";

export const PAKISTAN_GUIDE: Guide = {
  slug: "pakistan",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Pakistan | Karman Prep",
  description:
    "Acceptance rates for students from Pakistan and abroad, which universities give aid, what to send from FSc or A Levels, a month-by-month plan, and the visa.",
  headline: "How to get into a U.S. university from Pakistan",
  lede: "Your real chances, what it costs, what to send and when. It's written for students in FSc and A Levels, and for the parents helping them.",
  holds:
    "international acceptance rates, aid, what to send from FSc or A Levels, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Pakistan",
  sections: [
    {
      id: "start",
      title: "If nobody around you has done this",
      blocks: [
        {
          p: "Maybe your school has never sent a student to the United States. Your results are marks and grades, and the form asks for a GPA. One uncle says it's impossible, and an agent says it's easy if you pay him. It's hard to know who to believe.",
        },
        {
          p: "So we read what the universities themselves publish, and put the parts that matter to you in one place. It isn't impossible: [14,340 students from Pakistan](https://opendoorsdata.org/wp-content/uploads/2026/12/OD_Pakistan_Fact-Sheet-2026.pdf) studied in the United States in 2025-26, and 5,021 of them were undergraduates. It isn't easy either. What helps most is starting early and applying to the right mix of places.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `Almost no U.S. university says how many students it admits from Pakistan. We read the yearly reports of 40, and none splits its numbers by country. We found one system that does, the ${UC}. For fall 2025, at least 198 students at schools in Pakistan applied, and at least 113 got into one or more of its campuses. Berkeley took at least 12 of 173, and UCLA at least 14 of 157. Read those numbers with care. Most of the students came from a few private schools, such as Aitchison and Karachi Grammar. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `The United Kingdom does publish it. In 2025, [2,570 students in Pakistan](${UCAS}) applied to British universities by the usual route, and universities made offers on 66% of their applications. In the end, 695 of them were placed. Cambridge is another story: [96 applied and 5 got an offer](${CAMBRIDGE}).`,
        },
        ...CHANCES_TABLE,
      ],
    },
    {
      id: "score",
      title: "Where a strong SAT score helps you",
      blocks: [
        SAT_REQUIRED,
        {
          p: "Even where you can choose, a score does something your grades can't. Someone reading your application in the United States may not know your school or your board. They can't tell if 85% in your FSc is ordinary or the best result in your city. Your SAT score is measured the same way as everyone else's, so it gives them something they already know how to read.",
        },
        {
          p: `Admissions offices say this themselves. ${WASHINGTON_AND_LEE} If you're in FSc, that means you. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "A score won't replace your grades, your essays or your teachers' words. But your Matric or O Level results are already fixed, and your SAT score isn't. You can study for it, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the scores each program looks for](/sat-prep/pakistan), including IBA and LUMS at home.`,
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "cost",
      title: "Paying for it",
      blocks: [
        NEED,
        {
          points: [...NEED_LISTS, scoreAwards("pakistan")],
        },
        FULL_NEED,
        {
          list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE],
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Pakistan",
      blocks: [
        {
          points: [
            [
              "Your results",
              `Ask your school to send your Matric and FSc Part I result cards, or your O Level results and predicted A Levels, with your school marks for this year. ${NO_GPA}`,
            ],
            [
              "IBCC and WES",
              "None of the U.S. admission pages we read asks first-year applicants for IBCC attestation. Some want copies [stamped by your board](https://www.unt.edu/admissions/international/required-academic-credentials.html), a few ask for an outside evaluation of your marks, and others do it themselves. Don't pay for anything until a university on your list asks.",
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} A principal or vice principal is a good choice. Talk to them early, because they'll need to write about you and send your results.`,
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} Tutoring your cousins, helping in a shop or looking after a grandparent all belong there.`,
            ],
            [
              "English",
              `Rules differ. ${ENGLISH_YEARS} [Texas State](https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/pakistan.html) wants one from every student in Pakistan. Ask your school for a letter saying it teaches in English.`,
            ],
          ],
        },
      ],
    },
    {
      id: "essay",
      title: "Writing your essay",
      blocks: [
        {
          p: "Your essay is the one place where nobody can compare you with a marks sheet. You don't need a tragedy or a prize. Write about something small that only you could write: an argument you changed your mind about, the thing you fix at home, the question you kept asking after class.",
        },
        {
          p: `Then read it aloud. If it doesn't sound like you, change it until it does. Let someone check your spelling, but don't let anyone write it. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: "This is for a student in the first year of FSc or A Levels now, starting university in fall 2028. The dates follow this year's pattern, because next year's aren't out yet. Check each one in August.",
        },
        {
          calendar: [
            [
              "This winter",
              "Register with EducationUSA. Take a practice SAT to find your starting score. Tell your school you plan to apply abroad.",
            ],
            [
              "Spring 2027",
              "Take the SAT for the first time, on [the date that misses your exams](/sat-prep/pakistan#spw-taking).",
            ],
            [
              "Summer 2027",
              "Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING,
            [
              "May 1, 2028",
              "The last day to accept one offer. If you're in FSc, first ask in writing if you can start on your Part I marks, because Part II results may come after classes begin.",
            ],
            AFTER_YES,
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "If you're in your last year now",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "Two warnings. Most large scholarships close by February, and a visa can take months. And if you take FSc Part II in 2027, your result may come after classes begin: in 2026 [the Federal Board](https://www.fbise.edu.pk/notifications/Result_hssc_first_annual_2026.pdf) set its results for September 9. Ask each university, before you pay a deposit, if it will let you start on your Part I marks.",
        },
        {
          p: "Waiting a year is also a real choice. It gives you time for a better score, a better list and every scholarship deadline.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. In 2025, [about 7 in 10](${REFUSALS}) student visa applicants from Pakistan were refused. That's a hard number, and you should know it before your family spends money. Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Interviews are in Islamabad or Karachi.** [Lahore's consulate](https://tribune.com.pk/story/2617148/us-to-resume-regular-karachi-lahore-consular-services-from-july-20) now serves U.S. citizens only.",
            SAME_MONEY,
            SOCIAL_MEDIA,
            FOUR_YEARS,
            `**Rules change quickly.** On the day we checked, Pakistan wasn't on the [U.S. travel ban list](${TRAVEL_BAN}). Read the [U.S. Embassy's page](https://pk.usembassy.gov/visas/) before you pay for anything.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "[EducationUSA Pakistan](https://www.educationusa.pk/signup/free-advising-services.cfm) is the U.S. government's advising service. It has centers in Islamabad, Lahore and Karachi, and seeing an adviser is free. Fill in its short form and one of them will look at your plans with you.",
        },
        ...AGENTS,
        CHECK_THE_COLLEGE,
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Sit down with your family and agree on what you can pay each year.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "Register with EducationUSA. It takes a few minutes.",
            "Ask your principal who would send your results if you applied.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
