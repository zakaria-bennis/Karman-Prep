// Getting into a U.S. university from Morocco. Sources and confidence: docs/search/guides/morocco.md and
// acceptance.md.
import {
  ACTIVITIES,
  AFTER_YES,
  AGENTS,
  AID_PAPERS,
  ANY_OFFICIAL,
  APPLYING,
  APPLY_SOON,
  ASK_FOR_AID,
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
  NORTH_AFRICA_REFUSALS,
  NOT_YOUR_WORK,
  PATTERN,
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

export const OFFICE =
  "https://www.oc.gov.ma/fr/etudiants-marocains-a-letranger/voyages-pour-etudes-a-l-etranger";
export const TEXAS_STATE =
  "https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/morocco.html";
export const BOSTON = "https://www.bu.edu/admissions/apply/international/application-instructions/";

export const MOROCCO_GUIDE: Guide = {
  slug: "morocco",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Morocco | Karman Prep",
  description:
    "For Moroccan bac, French bac and American school students: chances, aid, how your marks are read, the Office des Changes rules, a calendar and the visa.",
  headline: "How to get into a U.S. university from Morocco",
  lede: "Your chances, who pays, how your marks are read, and how your family can send the money. It's for students in the Moroccan bac, the French bac or an American school, and for their parents.",
  holds:
    "acceptance rates, aid, how bac marks are read, the Office des Changes rules for tuition, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Morocco",
  sections: [
    {
      id: "start",
      title: "When everyone else is looking at France",
      blocks: [
        {
          p: "In most lycées, the talk is about prépa, medicine, or Campus France. If you say the United States, people ask how you'll pay and who you know there. Both are fair questions, and this guide tries to answer them.",
        },
        {
          p: "You also start with something useful. If you're in the Moroccan bac, your regional exam gives you an official mark a year before you finish, and it counts for a quarter of your bac. If you're in the French bac, your Première exams do the same job. When you apply in the fall, you already have a real result to show. Students in many countries don't.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `We read the yearly reports of 40 U.S. universities, and none says how many students it admits from Morocco. The ${UC} does, but the numbers are tiny. For fall 2025 it shows 22 applicants from one school in Morocco, and 7 got into one or more of its campuses. That's too few to tell you anything about yourself. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `If you're also thinking about the United Kingdom, [545 students in Morocco](${UCAS}) applied there by the usual route in 2025. Universities made offers on 62% of their applications, and 155 students were placed.`,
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
          p: `Your marks are out of 20, and U.S. universities don't agree on what they mean. [Texas State](${TEXAS_STATE}) reads a 14 as a B and a 16 as an A. Someone who has never seen a Moroccan bulletin may think 14 out of 20 is a poor mark, when you know what it took. Your SAT score needs no explaining.`,
        },
        {
          p: `${WASHINGTON_AND_LEE} If you're in the Moroccan or the French bac, that means you. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "A score won't replace your marks, your essays or your teachers' words. But once your regional mark is in, it's fixed, and your SAT score isn't. You can study for it, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the test dates that miss the regional and the bac](/sat-prep/morocco#spw-taking).`,
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "cost",
      title: "Paying for it",
      blocks: [
        {
          p: "We found no full scholarship, from the state or a foundation, that sends students from Morocco to the United States for a bachelor's degree. The money comes from the universities themselves, so where you apply matters more than anything else in this part.",
        },
        NEED,
        { points: [...NEED_LISTS, scoreAwards("morocco")] },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "money",
      title: "Sending money: the Office des Changes",
      blocks: [
        {
          p: `Many families think tuition is hard to send. The [rules for 2026](${OFFICE}) are more generous than people expect:`,
        },
        {
          points: [
            [
              "Tuition",
              "Your bank can send the full amount on the university's invoice. An admission letter is enough, even a conditional one.",
            ],
            [
              "Living costs",
              "Up to 15,000 DH a month, and more if the university puts a higher amount in writing. Your bank can send up to 12 months ahead, or 4 months if you only have a letter of pre-enrollment. Older pages say less.",
            ],
            [
              "Rent",
              "The amount on the lease. If you'll live on campus, ask the university for a page that lists housing and meals as two separate amounts.",
            ],
            [
              "One bank",
              "You choose one bank to hold your file, and only that bank can pay. Renew the papers each year.",
            ],
            [
              "The four-month rule",
              "If you start with a letter of pre-enrollment, you have four months from the first payment to bring proof that you've enrolled. Put it in your calendar before you fly.",
            ],
          ],
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Morocco",
      blocks: [
        {
          points: [
            [
              "Your marks",
              `Universities usually want your bulletins for the last three years, then your bac. [Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/) asks for years 9, 10 and 11 while you're still in school. Send your regional exam results too. ${NO_GPA}`,
            ],
            [
              "French papers need translating",
              `So do Arabic ones. [Boston University](${BOSTON}) wants a notarized English translation with the original. Check what each university accepts before you pay a translator.`,
            ],
            [
              "Coefficients",
              "Readers in the United States won't expect them. Ask your school to add a line saying which subjects count most in your track.",
            ],
            [
              "If you're in the French bac",
              "Send your bulletins from Troisième, Seconde and Première, with predicted grades. Some universities give credit for a strong spécialité, so ask.",
            ],
            [
              "Apostille",
              "None of the pages about Morocco that we read asks for one. Don't pay for it until a university does.",
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} The proviseur or the directeur can do it. Go early, and offer to explain the form.`,
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} Helping in the family shop, coaching the younger kids on your street or translating papers for your grandparents all belong there.`,
            ],
            [
              "English",
              `If your school teaches in Arabic or French, plan on a test. [Texas State](${TEXAS_STATE}) wants one from every student with a Moroccan bac. ${ENGLISH_YEARS} That can help if you're at an American school.`,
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
          p: "Forget the dissertation. There's no thesis, antithesis and synthesis here, and no need to quote anyone. A U.S. essay is closer to a story you'd tell a friend: one moment, what you did, what you think about it now.",
        },
        {
          p: `You probably live in three languages, or four, and move between them without noticing. That's normal to you and interesting to someone else, if you can show it in one small scene. Write a first version in whichever language comes easily, then tell it again in simple English yourself. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This is for a student in the first year of the bac now, starting university in fall 2028. ${PATTERN}`,
        },
        {
          calendar: [
            ["This winter", "Take a practice SAT to find your starting score."],
            [
              "Spring 2027",
              "Prepare for the regional exam first. It's a quarter of your bac. Then take the SAT on [a date that misses it](/sat-prep/morocco#spw-taking).",
            ],
            [
              "Summer 2027",
              "Get your regional results and three years of bulletins translated. Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING,
            ["May 1, 2028", "The last day to accept one offer."],
            [AFTER_YES[0], `${AFTER_YES[1]} Open your file at the bank with the admission letter.`],
            [
              "June 2028",
              "The national exam. Send your final marks when they come. In 2026, results came out on June 17.",
            ],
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
          p: "Your bac results should come in time. In 2026 they came on June 17, and on July 11 after the retake. The visa is what needs the time, so ask for your I-20 as soon as you accept, and don't wait for June.",
        },
        {
          p: "Most large scholarships close by February. Waiting a year is also a real choice, because it gives you time for a better score, a better list and every deadline.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. We found no refusal rate for Morocco alone. ${NORTH_AFRICA_REFUSALS} Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Interviews are at the consulate in Casablanca,** not at the embassy in Rabat. In December 2026 the wait for students was [about a month](https://www.visainterviews.com/guides/international-student-visas/f1-visa-wait-times).",
            "**Prepare in English.** You need [enough English for your course](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-E/part-41/subpart-G/section-41.61), and the officer may want to hear it.",
            SAME_MONEY,
            SOCIAL_MEDIA,
            FOUR_YEARS,
            "**If you're a man, answer the military service census** when you're called. Studying is [a ground for exemption](https://adala.justice.gov.ma/api/uploads/2025/10/22/dahir%20n%C2%B0%201-19-03%20portant%20promulgation%20de%20la%20loi%20n%C2%B0%2044-18%20relative%20au%20service%20militaire-1761130206928.pdf), and you'll need proof of enrollment. You can still be called once your studies end.",
            `**Your passport is what counts.** On the day we checked, Morocco wasn't on the [U.S. travel ban list](${TRAVEL_BAN}), but several West African countries were. If you study here on another passport, look for that country. Then read the [U.S. Embassy's page](https://ma.usembassy.gov/visas/) before you pay for anything.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "EducationUSA is the U.S. government's advising service. [Its regional page](https://sites.google.com/educationusa.org/educationusamiddleeast/home) lists one center for Morocco, in Casablanca. It has moved, so write to casablanca@educationusa.org first. Ask where to go, and if you can speak French or Arabic.",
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
            "Find your bulletins for the last three years and scan them.",
            "Ask your school who would send your marks and write about you.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
