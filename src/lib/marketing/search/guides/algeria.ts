// Getting into a U.S. university from Algeria. Sources and confidence: docs/search/guides/algeria.md and
// acceptance.md. The parallel currency market is never suggested.
import {
  ACTIVITIES,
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

export const TEXAS_STATE =
  "https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/algeria.html";
export const BOSTON = "https://www.bu.edu/admissions/apply/international/application-instructions/";

export const ALGERIA_GUIDE: Guide = {
  slug: "algeria",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Algeria | Karman Prep",
  description:
    "For bac students in Algeria: what your family can legally send, universities that cover the full cost, how marks are read, a calendar and the visa.",
  headline: "How to get into a U.S. university from Algeria",
  lede: "Start with the money, because that's the hard part here. Then your chances, your papers, your dates and the visa. It's for students in the bac, and for their parents.",
  holds:
    "what a family can legally send abroad, universities that cover full need, how bac marks are read, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Algeria",
  sections: [
    {
      id: "start",
      title: "Very few people have done this",
      blocks: [
        {
          p: "You probably don't know anyone who went from an Algerian lycée to a U.S. university. In your class, people talk about France, or Canada. Whatever you've heard about those countries, the rules for the United States are different, so start fresh.",
        },
        {
          p: "It can be done. It's also hard, and mostly for one reason, so this guide starts there and not with the application.",
        },
      ],
    },
    {
      id: "money",
      title: "The first question: what can you legally send?",
      blocks: [
        {
          p: "In other countries we tell families to work out what they can pay. In Algeria the question is what you can send. A family can have savings in dinars and still not be able to pay a U.S. bill.",
        },
        {
          points: [
            [
              "The study allowance",
              "The Bank of Algeria's limit is [9,000 dinars a month](https://www.bank-of-algeria.dz/stoodroa/2023/01/instruction072000.pdf), for ten months a year. That's about $65 a month. The rule dates from 2000, and we found nothing newer. Anything above it needs [the Bank of Algeria's agreement first](https://www.bank-of-algeria.dz/stoodroa/2023/01/instruction0996.pdf). It's for students who are already enrolled and have no scholarship, so ask if aid from your university counts as one. Ask your bank, in writing, if it still pays the allowance and how to ask for more.",
            ],
            [
              "A foreign-currency account",
              "This is the clearest legal route. If a parent has a compte devises, [the money in it can be sent abroad](https://www.bank-of-algeria.dz/wp-content/uploads/2020/01/note022018.pdf). In 2018 the Bank of Algeria told banks to stop putting obstacles in front of payments for studies. Keep every statement, because a U.S. university and a visa officer will ask where the money came from.",
            ],
            [
              "A relative abroad",
              "Someone in France, Canada or the Gulf can pay the university directly or sponsor you. They'll need to show their own papers.",
            ],
            [
              "The travel allowance isn't for this",
              "It won't pay tuition. It's 750 euros a year, or 300 if you're under 19, for [your own spending on a trip](https://www.bank-of-algeria.dz/stoodroa/2026/07/Instruction-N%C2%B007-2026-droit-de-change-du-13-07-2026.pdf). Passing it to someone else can get you prosecuted.",
            ],
          ],
        },
        {
          p: "If you have no foreign currency and no relative who can help, don't give up. Build your list from universities that cover the full cost, and ask each one what's left for you to pay. Flights, insurance and the first weeks often are.",
        },
      ],
    },
    {
      id: "cost",
      title: "Universities that can cover the cost",
      blocks: [
        {
          p: "We found no full scholarship, from the state or a company, that sends students from Algeria to the United States for a bachelor's degree. The universities' own aid is the route.",
        },
        NEED,
        { points: [...NEED_LISTS, scoreAwards("algeria")] },
        {
          p: "A scholarship for part of the cost sounds good, but only if you can legally send the rest. For most families here, the first two lists matter most.",
        },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `Almost nobody publishes a number for Algeria. We read the yearly reports of 40 U.S. universities, and none has one. In the United Kingdom, [160 students in Algeria](${UCAS}) applied by the usual route in 2025. Universities made offers on 65% of their applications, and 60 students were placed.`,
        },
        ...CHANCES_TABLE,
        {
          p: "The universities that cover everything are also the hardest to get into. That's why your marks, your essays and your score all matter so much, and why it makes sense to apply to several of them and not just one.",
        },
      ],
    },
    {
      id: "score",
      title: "Where a strong SAT score helps you",
      blocks: [
        SAT_REQUIRED,
        {
          p: `A 16 in the Algerian bac is rare. In 2026, [about 21,800 candidates](https://news.radioalgerie.dz/fr/node/90187) in the whole country had between 16 and 18, and 1,232 had 18 or more. A reader in the United States won't know that. They may see 14 out of 20 and think of 70%. Your SAT score means the same thing to them as it does for a student from Boston.`,
        },
        { p: `${WASHINGTON_AND_LEE} That means you. ${HARVARD_GRADES}` },
        CORNELL_STUDY,
        {
          p: "It also comes at the right time. Your bac results come out in July, after every decision has been made. An SAT score is a result from outside your school that you can send in the fall. It won't replace your marks, your essays or your teachers' words, but you can study for it, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the center in Algiers and how to pay the fee](/sat-prep/algeria#spw-taking).`,
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Algeria",
      blocks: [
        {
          points: [
            [
              "Your marks",
              `Send your bulletins for the last three years, and your BEM result. [Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/) asks for years 9, 10 and 11 while you're still in school. ${NO_GPA}`,
            ],
            [
              "Everything in English",
              `Your bac diploma and marks are [issued in Arabic](https://www.nuffic.nl/en/education-systems/algeria/grades-and-study-results). [Boston University](${BOSTON}) wants a notarized English translation with the original. Do your school marks now, so only the bac is left for July.`,
            ],
            [
              "Tell them what a 16 means",
              "Ask your school or a teacher to write one line about how rare your marks are. They know, and the reader doesn't.",
            ],
            [
              "Apostille",
              "Algeria has [used the apostille since July 9, 2026](https://www.aps.dz/en/algeria/national-news/mr1sxdn3-foreign-affairs-ministry-outlines-apostille-process-effective-july-9th), so older advice about stamps from embassies is out of date. None of the pages about Algeria that we read asks for one, so don't pay for it until a university does.",
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} The proviseur or the directeur can do it. They may write in Arabic or French, and then you'll need a translation.`,
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} Repairing phones for the neighborhood, helping on your grandparents' land or running a page online all belong there.`,
            ],
            [
              "English",
              `Plan on a test. [Texas State](${TEXAS_STATE}) wants one from every student with an Algerian bac, and most universities ask when you were taught in Arabic or French.`,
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
          p: "Nobody will mark this out of 20. You don't need long sentences or a famous quotation. Tell the reader about one thing they couldn't guess from your marks: something you built, a decision you made alone, a place you go when the house is too loud.",
        },
        {
          p: `If your English feels small, use it anyway. Clear and simple is what they like. Write it yourself, read it aloud, and ask a teacher only to check it. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This is for a student in the second year of lycée now, starting university in fall 2028. ${PATTERN}`,
        },
        {
          calendar: [
            [
              "This winter",
              "Ask the money question at home. Take a practice SAT to find your starting score.",
            ],
            [
              "Spring 2027",
              "Take the SAT for the first time, on [a date that suits your school year](/sat-prep/algeria#spw-taking).",
            ],
            [
              "Summer 2027",
              "Get three years of marks translated. Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING,
            ["May 1, 2028", "The last day to accept one offer."],
            [
              "The same week you accept",
              "Ask for your I-20, the form you need for a visa, and book your interview. Don't wait for the bac.",
            ],
            [
              "June and July 2028",
              "The bac, then your results. Have them translated and sent at once.",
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
          p: "Look at that list with the money question in mind. An easy yes from a university you can't pay isn't an offer you can use.",
        },
        {
          p: "Time is short too. The wait for a student interview in Algiers was about three months in December 2026, so an offer in June would probably come too late for August. Waiting a year is a real choice here. It gives you the bac in your hand, a better score, and every aid deadline.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. We found no refusal rate for Algeria alone. ${NORTH_AFRICA_REFUSALS} Be ready to explain, in your own words, why you chose this university, who is paying and where that money is, and what you'll do afterwards. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            "**Book before the bac.** In December 2026 the wait for a student interview in Algiers was [about three months](https://www.visainterviews.com/guides/international-student-visas/f1-visa-wait-times). Visitors wait much less, so don't mix up the two numbers.",
            APPLY_SOON,
            "**Prepare in English.** You need [enough English for your course](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-E/part-41/subpart-G/section-41.61), and the officer may want to hear it.",
            "**The visa bond isn't for students.** It's for [people on visitor visas](https://www.govinfo.gov/content/pkg/FR-2026-08-03/html/2026-15726.htm). A parent from Algeria who wants to travel with you could be asked for $10,000 to $20,000.",
            "**If you'll be under 19 when you fly, you're still a minor at the border.** If you travel without your parents, you need [an authorization from the parent who is your legal guardian](https://www.algerie360.com/autorisation-parentale-algerie-enfant-mineur/). That's usually your father, but it can be your mother, for example after a divorce. Your town hall or a police station can legalize it.",
            "**If you're a man, keep your military service papers in order.** You [register at your commune](https://www.mdn.dz/site_principal/sommaire/service/recensement29_fr.php) in the year you turn 17. From 19, students can ask to put service off, and renew that each year with proof of enrollment.",
            SOCIAL_MEDIA,
            FOUR_YEARS,
            `**Rules change quickly.** On the day we checked, Algeria wasn't on the [U.S. travel ban list](${TRAVEL_BAN}). Read the [U.S. Embassy's page](https://dz.usembassy.gov/visas/) before you pay for anything.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "EducationUSA is the U.S. government's advising service. [Its regional page](https://sites.google.com/educationusa.org/educationusamiddleeast/home) lists one center for Algeria, at the U.S. Embassy in Algiers. Write to algiers@educationusa.org, say what your family can legally send, and ask which universities make sense. Ask if you can speak Arabic or French.",
        },
        ...AGENTS,
        {
          p: "Fake agencies are a known problem in Algiers. In 2026 the German embassy there [warned people applying for its visas](https://observalgerie.com/2026/03/12/immigration/arnaques-aux-visas-lambassade-dallemagne-en-algerie-met-en-garde/) about fake agencies that offer quick results, then take their money and personal data.",
        },
        CHECK_THE_COLLEGE,
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Ask at home: do we have foreign currency in a bank, or a relative abroad who could help?",
            "Write down 8 to 10 universities, starting with the ones that meet full need.",
            "Email EducationUSA in Algiers.",
            "Collect three years of marks and your BEM, and ask a translator for a price.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
