// Getting into a U.S. university from Tunisia. Sources and confidence: docs/search/guides/tunisia.md and
// acceptance.md. The money rules are the central bank's circular 2025-10.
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
  UCAS,
  VISA_FEES,
  WASHINGTON_AND_LEE,
  YOUR_MIDNIGHT,
  scoreAwards,
} from "./shared";
import type { Guide } from "./types";

export const CENTRAL_BANK = "https://www.bct.gov.tn/bct/siteprod/documents/Cir_2025_10_fr.pdf";
export const TEXAS_STATE =
  "https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/tunisia.html";
export const BOSTON = "https://www.bu.edu/admissions/apply/international/application-instructions/";

export const TUNISIA_GUIDE: Guide = {
  slug: "tunisia",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Tunisia | Karman Prep",
  description:
    "For bac students in Tunisia: chances, aid, the central bank's limit on living costs, approved agencies, how your marks are read, a calendar and the visa.",
  headline: "How to get into a U.S. university from Tunisia",
  lede: "Your chances, who pays, the bank rule that surprises families, and what to do before the bac. It's for students in the Tunisian or the French bac, and for their parents.",
  holds:
    "acceptance rates, aid, the central bank's limits on tuition and living costs, approved agencies, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Tunisia",
  sections: [
    {
      id: "start",
      title: "Your bac is only a few days in June",
      blocks: [
        {
          p: "In Tunisia, your bac average comes almost entirely from the exam. A university in the United States reads it the other way around. It looks at your four years of lycée, your essays and what your teachers say, and it decides months before you take the bac.",
        },
        {
          p: "That can be good news. If you work steadily but exams make you nervous, four years of marks tell a fuller story than one week. It also means that this year's ordinary tests count more than people around you think.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `Almost nobody publishes a number for Tunisia. We read the yearly reports of 40 U.S. universities, and none has one. In the United Kingdom, [80 students in Tunisia](${UCAS}) applied by the usual route in 2025. Universities made offers on 56% of their applications, and 20 students were placed.`,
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
          p: `If you're in the Tunisian bac, you won't have a national result yet when you apply, because the exam is still months away. An SAT score can fill that gap. It's also easier to read than a mark out of 20: [Texas State](${TEXAS_STATE}) counts a 14 as a B, and another university may see it differently.`,
        },
        {
          p: `${WASHINGTON_AND_LEE} If you're in the Tunisian or the French bac, that means you. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "A score won't replace your marks, your essays or your teachers' words. But last year's marks are already fixed, and your SAT score isn't. You can study for it, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the spring date that misses the bac](/sat-prep/tunisia#spw-taking), and the centers in Tunis and Sousse.`,
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "cost",
      title: "Paying for it",
      blocks: [
        {
          p: "Tunisia gives scholarships abroad to its best bac results, but in 2026 [none of them was for the United States](https://www.webdo.tn/fr/actualite/national/bac-2026-155-bourses-dexcellence-pour-etudier-en-france-en-allemagne-et-en-tunisie/397402/). We found no other full scholarship for a bachelor's degree there. The money comes from the universities themselves.",
        },
        NEED,
        { points: [...NEED_LISTS, scoreAwards("tunisia")] },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "money",
      title: "The bank rule that surprises families",
      blocks: [
        {
          p: `The [central bank's rules](${CENTRAL_BANK}) treat tuition and living costs as two separate things. Tuition is open. Living costs have a limit.`,
        },
        {
          points: [
            [
              "Tuition",
              "Your bank can send the amount on the university's invoice, straight to the university.",
            ],
            [
              "Living costs",
              "Up to 4,000 dinars a month for ten months, and 6,000 dinars a year for settling in. Together that's about $14,650 a year. A room and meals at many U.S. universities cost more. If you win a scholarship, the bank takes it off this amount, so ask how it will treat aid from your university.",
            ],
            [
              "It goes month by month",
              "The bank normally can't send living costs ahead. Before classes start, only the 6,000 dinars for settling in can go. U.S. universities often bill housing and meals by the semester, so ask yours for a monthly payment plan before you accept. There's one exception: a letter from the university saying the money must come in advance, and a blocked account abroad to receive it. Ask your bank if that could work for you.",
            ],
            [
              "You can't mix them",
              "Housing and meals can't travel inside the tuition payment, and U.S. bills often put them on one page. Ask the university for an invoice with tuition and required fees only, and look at the price of housing before you choose. For more than the limit, your bank has to ask the central bank first.",
            ],
            [
              "One bank, one file",
              "Open a study file at one bank and renew it every year. The rules also cover students who don't have the bac yet. Take your admission or pre-enrollment letter to the bank and ask to open the file in the spring, so you can pay a deposit.",
            ],
            [
              "Three months",
              "If you start with a letter of pre-enrollment, you have three months from the start of the year to bring proof that you've enrolled.",
            ],
            [
              "If the visa is refused",
              "The family has to start getting the money back within 15 working days, then bring it home within 60 days of receiving it. The same rule applies if you drop out. So ask about refunds before you pay anything.",
            ],
          ],
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Tunisia",
      blocks: [
        {
          points: [
            [
              "Your marks",
              `Tunisia has 13 school years and the U.S. form has 12, so ask each university how to enter yours. [Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/) asks for years 9, 10 and 11 while you're still in school. By number, that starts with your 9ème de base. ${NO_GPA}`,
            ],
            [
              "French papers need translating",
              `So do Arabic ones. [Boston University](${BOSTON}) wants a notarized English translation with the original. Check what each university accepts before you pay a translator.`,
            ],
            [
              "Say how hard the bac is",
              "In 2026 only [about half of the candidates](https://businessnews.com.tn/2026/07/09/bac-2026-plus-de-23-000-candidats-repeches-le-taux-de-reussite-final-franchit-les-50/1409524/) had passed, even after the retake. Ask your school or a teacher to say what your marks mean where you are.",
            ],
            [
              "If you're in the French bac",
              "Send your bulletins from Troisième, Seconde and Première, with predicted grades. Some universities give credit for a strong spécialité, so ask.",
            ],
            [
              "Apostille",
              "None of the pages about Tunisia that we read asks for one. Don't pay for it until a university does.",
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} The directeur of your lycée can do it. Go early, and offer to explain the form.`,
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} The robotics club counts, and so does helping with the olive harvest, looking after a cousin or fixing the family's computers.`,
            ],
            [
              "English",
              `If your school teaches in Arabic and French, plan on a test. [Texas State](${TEXAS_STATE}) wants one from every student with a Tunisian bac.`,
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
          p: "This isn't a philosophy paper. Nobody wants an introduction, a problem and two sides. They want to hear one person talking. Start in the middle of something that happened, and tell it plainly: the night the internet was down and you fixed it, the joke your family still tells about you, the subject you pretended to like.",
        },
        {
          p: `Write a first version in Arabic or French if that's easier, then tell it again in simple English yourself. Read it aloud. A teacher can check your grammar, but nobody else should write it. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This is for a student in the third year of secondary school now, starting university in fall 2028. ${PATTERN}`,
        },
        {
          calendar: [
            ["This winter", "Take a practice SAT to find your starting score."],
            [
              "Spring 2027",
              "Take the SAT for the first time, on [a date that suits your school year](/sat-prep/tunisia#spw-taking).",
            ],
            [
              "Summer 2027",
              "Get your school marks translated. Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING,
            ["May 1, 2028", "The last day to accept one offer."],
            [
              AFTER_YES[0],
              `${AFTER_YES[1]} Open your study file at the bank. Don't wait for the bac.`,
            ],
            ["June 2028", "The bac. Send your results as soon as you have them."],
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
          p: "Your bac results should come before classes begin: in 2026 they came on June 20, and on July 9 after the retake. The visa is the slow part. If you waited for your results to book, your interview could fall after the first day of class.",
        },
        {
          p: "Waiting a year is also a real choice, because most large scholarships close by February. If you're a man, ask the recruitment office first. A Defense Ministry official [said in December 2026](https://www.webdo.tn/fr/actualite/national/service-national-les-jeunes-nes-en-2006-appeles-a-regulariser-leur-situation-en-decembre/407967/) that someone who stops studying and then starts again can't put off military service for that reason alone.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. We found no refusal rate for Tunisia alone. ${NORTH_AFRICA_REFUSALS} Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Interviews are at the U.S. Embassy in Tunis.** In December 2026 the wait for students was [about two months](https://www.visainterviews.com/guides/international-student-visas/f1-visa-wait-times).",
            "**Prepare in English.** You need [enough English for your course](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-E/part-41/subpart-G/section-41.61), and the officer may want to hear it.",
            SAME_MONEY,
            "**The visa bond isn't for students.** It's for [people on visitor visas](https://www.govinfo.gov/content/pkg/FR-2026-08-03/html/2026-15726.htm), and Tunisia joined the list in April 2026. A parent who wants to travel with you could be asked for $10,000 to $20,000.",
            SOCIAL_MEDIA,
            FOUR_YEARS,
            `**Rules change quickly.** On the day we checked, Tunisia wasn't on the [U.S. travel ban list](${TRAVEL_BAN}). Read the [U.S. Embassy's page](https://tn.usembassy.gov/visas/) before you pay for anything.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "EducationUSA is the U.S. government's advising service. In Tunisia it works from AMIDEAST in Tunis, and [its own list](https://sites.google.com/educationusa.org/educationusamiddleeast/home) gives the address to write to. AMIDEAST in Sousse may be able to help too. AMIDEAST also sells courses and tests, so ask for EducationUSA by name. Write to tunisia@educationusa.org, and ask if you can speak French or Arabic.",
        },
        ...AGENTS,
        {
          p: "Tunisia gives you a way to check. In June 2025 the Ministry of Higher Education [published a list of 26 approved agencies](https://www.webdo.tn/fr/actualite/national/tunisie-etudes-a-letranger-alerte-sur-les-bureaux-non-agrees/378536/) and warned families about all the others. Look for the newest list at mes.tn before you pay anyone. An approved agency still can't get you admitted.",
        },
        CHECK_THE_COLLEGE,
        {
          p: "If you plan to come home and use your degree, read the ministry's rules on recognizing foreign degrees before you leave.",
        },
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Sit down with your family and agree on what you can pay each year, for tuition and for living.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "Look up the price of housing and meals at each one, and compare it with the bank's limit.",
            "Ask your school who would send your marks and write about you.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
