// Getting into a U.S. university from Egypt. Sources and confidence: docs/search/guides/egypt.md and
// acceptance.md. What only the Egyptian press reports is said to be reported.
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

export const EMBASSY = "https://egyptembassy.net/consular-services/military-service/";
export const COUNCIL =
  "https://scu.eg/faq_categories/%d8%a7%d9%84%d8%a7%d8%b9%d8%aa%d9%85%d8%a7%d8%af-%d8%a3%d9%88-%d8%a7%d9%84%d8%a7%d8%b9%d8%aa%d8%b1%d8%a7%d9%81-%d8%a8%d8%ac%d8%a7%d9%85%d8%b9%d8%a9-%d8%a3%d8%ac%d9%86%d8%a8%d9%8a%d8%a9/";

export const EGYPT_GUIDE: Guide = {
  slug: "egypt",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Egypt | Karman Prep",
  description:
    "For Thanaweya Amma, Baccalaureate, IGCSE and American Diploma students: chances, aid, the army travel permit, a degree Egypt will recognize, and the visa.",
  headline: "How to get into a U.S. university from Egypt",
  lede: "Your chances, who pays, what to send, and two things to plan before you leave: the army, and the mo'adala, which is getting your U.S. degree recognized in Egypt. It's for students in any system, and for their parents.",
  holds:
    "acceptance rates, aid, what to send from the Thanaweya Amma or an international school, the army travel permit, getting the degree recognized in Egypt, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Egypt",
  sections: [
    {
      id: "start",
      title: "More than one exam in July",
      blocks: [
        {
          p: "In Egypt, one set of exams can decide your faculty, and the whole house lives around it. U.S. universities don't work that way. They read three or four years of school marks, your essays, what your teachers say, and often a test score. A bad day in July doesn't end the story, and a good one doesn't finish it.",
        },
        {
          p: "This guide is for you whether you're in Thanaweya Amma, the new Baccalaureate, IGCSE or the American Diploma. It also covers two things that guides from other countries leave out: what a young man has to do before he can travel, and how to make sure your degree counts when you come home.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `We read the yearly reports of 40 U.S. universities, and none says how many students it admits from Egypt. The ${UC} does. For fall 2025, at least 69 students at schools in Egypt applied, and at least 32 got into one or more of its campuses. Fewer than half of them were counted as international students: at least 31 applied, and at least 12 got in. The rest were mostly U.S. citizens or residents. Berkeley and UCLA admitted so few that the numbers are hidden. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `If you're also thinking about the United Kingdom, [715 students in Egypt](${UCAS}) applied there by the usual route in 2025. Universities made offers on 59% of their applications, and 215 students were placed.`,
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
          p: "Egypt now has two national certificates side by side, plus the American Diploma, IGCSE, IB, STEM schools and Al-Azhar. Someone in Ohio can't be expected to know how a mark in one compares with a mark in another. Your SAT score means the same thing whichever one you're in.",
        },
        {
          p: `${WASHINGTON_AND_LEE} That means you, if you're in the Thanaweya Amma or the Baccalaureate. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "A score can do a second job here. [The University of Memphis](https://www.memphis.edu/admissions/basics/int-english.php) takes 540 in SAT Reading and Writing as proof of your English. Others have rules like it, so one test may save you paying for two.",
        },
        {
          p: "It won't replace your marks, your essays or your teachers' words. But last year's marks are already fixed, and your SAT score isn't. You can study for it, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the scores each program looks for](/sat-prep/egypt), including AUC at home.`,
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
          points: [
            ...NEED_LISTS,
            [
              "The Onsi Sawiris Scholarship",
              "[It pays](https://sawirisfoundation.org/scholarships/the-onsi-sawiris-scholarship-program-undergraduate/) university fees, living costs and travel at Harvard, Stanford, Chicago, Penn or MIT. It's for Egyptians who live in Egypt, and it covers engineering, economics, finance and management, but not computer science. You need a 1450 on the SAT, strong English and 90% or a 3.5 GPA, and you still have to be admitted. You also agree to come back to Egypt for two years. The round for August 2028 is open until July 31, 2027. If one paper or score is missing, the application isn't read.",
            ],
            scoreAwards("egypt"),
          ],
        },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "money",
      title: "Sending dollars from Egypt",
      blocks: [
        {
          points: [
            [
              "Use a bank, always",
              "[The banking law](https://eg.andersen.com/wp-content/uploads/2025/07/banking-law-no-194-of-2020.pdf) lets you send money abroad only through a bank or a licensed company. Dealing in currency outside them can mean 3 to 10 years in prison. Stay away from the dealer on the street, and also from the friend who says “I'll pay there, and you pay me here.” That can count as moving money without a license.",
            ],
            [
              "Study costs",
              "In 2023 the Central Bank said banks can send tuition and living costs [without the usual currency limits](https://www.maspero.eg/economy/2023/04/06/346977/), once parents show papers that prove the enrollment. We found nothing newer. Ask your bank which papers it wants, how long it takes, and if you need a dollar account. Get the answer in writing before you accept an offer.",
            ],
            [
              "Your card",
              "A card is fine for an application fee. For tuition it usually isn't, because banks set a [monthly limit on foreign payments](https://amwalalghad.com/2026/06/28/%d9%85%d8%b9-%d8%a7%d9%86%d8%b7%d9%84%d8%a7%d9%82-%d9%85%d9%88%d8%b3%d9%85-%d8%a7%d9%84%d8%b3%d9%81%d8%b1-%d8%a7%d9%84%d8%a8%d9%86%d9%88%d9%83-%d8%a7%d9%84%d9%85%d8%b5%d8%b1%d9%8a%d8%a9-%d8%aa%d8%b1/).",
            ],
          ],
        },
      ],
    },
    {
      id: "leave",
      title: "Before you leave: the army and the mo'adala",
      blocks: [
        {
          p: "Start both of these while you're still in Egypt. They're much harder to fix from another country.",
        },
        {
          points: [
            [
              "If you're a man",
              `You can't travel to study until your military service is settled or put off. [The Egyptian Embassy in Washington](${EMBASSY}) explains the steps. You register for “scientific supervision” with the Ministry of Higher Education, get your service put off until age 25 for a bachelor's degree, and then get a travel permit. The permit lasts one year. If you're exempt, for example as an only son, you still need the certificate that says so. A second nationality doesn't excuse you by itself.`,
            ],
            [
              "Every year after that",
              "You renew it. Before you fly home, have your enrollment letter and grades certified by the [Egyptian cultural office](https://eecous.org/services/other/military-deferment-for-students) in the United States, and then by an Egyptian consulate. The renewal itself is done in Egypt. If you skip this, you could come home for the summer and not be able to go back. At least half of your teaching has to be in person too.",
            ],
            [
              "If you want your degree to count in Egypt",
              `Only the Supreme Council of Universities can recognize it, and it looks at each case after you graduate. [It says](${COUNCIL}) the university has to be accredited in the United States and listed by the American Council on Education. Study full time and in person, not online.`,
            ],
            [
              "Your Thanaweya Amma mark matters now",
              "The council [has told the press](https://www.youm7.com/7381587) that your total can't be more than 5% below that year's minimum for the same faculty at private and national (ahleya) universities in Egypt. The missions office checks your certificate before it gives a travel permit. Ask both offices about your case, in writing, before you pay a deposit.",
            ],
            [
              "Your section, and supervision",
              "[Masrawy reports](https://www.masrawy.com/news/education-universityeducation/details/2026/6/5/2997987/) that everyone who wants recognition, women as well as men, has to register for supervision. It also says engineering and computing need the mathematics section, and medicine needs the science section.",
            ],
            [
              "If you want to be a doctor",
              "In the United States, medical school comes after a bachelor's degree, and [few international students get in](https://students-residents.aamc.org/applying-medical-school/applying-medical-school-international-applicant). Think hard before you leave a place in medicine at home.",
            ],
          ],
        },
        {
          p: "Start as soon as you have an admission letter. Ask how to get the enrollment papers certified while you're still here, because the instructions don't make that clear.",
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Egypt",
      blocks: [
        {
          points: [
            [
              "Your marks",
              `Universities want the years before the final exam as well. [UMass Amherst](https://www.umass.edu/admissions/undergraduate-admissions/apply/international-students/international-credentials-country) asks for years 9, 10 and 11 while you're still in school. They may not count toward your Thanaweya Amma total, but they count here. ${NO_GPA}`,
            ],
            [
              "Arabic and English",
              "Many universities want both. [Kent State](https://www.kent.edu/node/1004477) asks for your transcripts and certificate in English and in the original language. Ask your school early for an English copy, and use a certified translator if it can't give one.",
            ],
            [
              "Stamps",
              "None of the U.S. pages about Egypt that we read asks for a Foreign Ministry stamp. Don't pay for one until a university asks. Egypt's missions office does want a certified copy, though, so you'll need one if you're a man or if you want your degree recognized.",
            ],
            [
              "If you're in the Baccalaureate",
              "Yours will be the first class to finish it, in 2028. Ask each university, in writing, how it will read your certificate.",
            ],
            [
              "If you're at an American school",
              "Ask if the school itself is still accredited, because a U.S. university may check.",
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} The principal or the student affairs office is a good place to start. They may never have filled in a U.S. form, so go early and sit with them.`,
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} If private lessons take most of your evenings, that's real, and you can say so. Helping in your family's shop, teaching at the mosque or church, or looking after your grandmother all belong there.`,
            ],
            [
              "English",
              `If you were taught in Arabic, plan on a test. ${ENGLISH_YEARS} Some don't count an English school in Cairo at all: the [University of Houston](https://www.uh.edu/undergraduate-admissions/apply/international/english-language-requirements/) excuses only listed countries, and Egypt isn't one.`,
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
          p: "This isn't a ta'beer with a model answer. Nobody is looking for proverbs or big words. The reader wants to meet one person, so pick something small that belongs to you: what you hear from your balcony at two in the morning, the thing you and your brother never agree on, the question your teacher told you to stop asking.",
        },
        {
          p: `If you think in Arabic, write the first version in Arabic, then tell the same story in simple English yourself. Read it aloud at the end. Someone can check your grammar, but don't let a teacher, a center or an app write it. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This is for a student in Grade 11 now, starting university in fall 2028. ${PATTERN}`,
        },
        {
          calendar: [
            [
              "This winter",
              "Take a practice SAT to find your starting score. Ask for your Grade 9 and 10 marks in English. Grade 9 is third preparatory, so you may have to go back to your old school.",
            ],
            [
              "May 1, 2027",
              "Take the SAT for the first time. June 5 is only a week before the Grade 11 Baccalaureate exams. If you're doing IGCSE or A Levels, March 6 is better.",
            ],
            [
              "By July 31, 2027",
              "If you're trying for the Onsi Sawiris Scholarship, send your application, with your SAT and English scores ready. June 5 is the last SAT before that date.",
            ],
            [
              "Summer 2027",
              "Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING,
            ["May 1, 2028", "The last day to accept one offer."],
            AFTER_YES,
            [
              "The same week",
              "Open your supervision file. If you're a man, start your army papers too.",
            ],
            [
              "June to August 2028",
              "Final exams, results, translation, then the travel permit. These weeks go quickly.",
            ],
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "If you're in Grade 12 now",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "Look at August before you decide. Thanaweya Amma exams are due to end on [July 21, 2027](https://www.masrawy.com/news/education-schooleducation/details/2026/9/9/3045420/). In 2026 schools gave out the certificate [from August 3](https://www.egypttelegraph.com/article/267130/), and many U.S. universities begin in the second half of August. That leaves two or three weeks for the certificate and the translation. For a man it may not be enough, because the travel permit needs several approvals. If that's you, ask about a January start from the beginning.",
        },
        {
          p: "Ask each university three things before you pay a deposit: will it take your final results in August, can you arrive late, and could you start in January instead? If you're at an international school you'll finish earlier, but a man still needs the permit.",
        },
        {
          p: "Waiting a year is also a real choice. It gives you time for a better score, a better list and the Onsi Sawiris round. If you're a man, ask first what a year without a university does to your army papers.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `You may have heard that America stopped visas for Egyptians. That was never true for students. A pause announced in January 2026 did name Egypt, but it was only for people moving to the United States for good, and [a court struck it down in August](https://www.ellis.com/resources/75-country-visa-ban-struck-down). On the day we checked, Egypt wasn't on the [U.S. travel ban list](${TRAVEL_BAN}) either.`,
        },
        {
          p: `Even so, an offer isn't a visa. We found no refusal rate for Egypt alone. ${NORTH_AFRICA_REFUSALS} Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Interviews are in Cairo.** If you live in Alexandria or Upper Egypt, plan the trip. In December 2026 the wait for students was [under half a month](https://www.ellis.com/visa-appointment-wait-times), but it's longer in summer.",
            SAME_MONEY,
            SOCIAL_MEDIA,
            FOUR_YEARS,
            "**Rules change quickly.** Read the [U.S. Embassy's page](https://eg.usembassy.gov/visas/) before you pay for anything.",
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "EducationUSA is the U.S. government's advising service. Many pages still send you to AMIDEAST for it, but [its regional page](https://sites.google.com/educationusa.org/educationusamiddleeast/home) now lists one center for Egypt, at the U.S. Embassy in Cairo. Write to cairo@educationusa.org and ask where to go before you travel. AMIDEAST is still the place for questions about the Onsi Sawiris Scholarship.",
        },
        ...AGENTS,
        CHECK_THE_COLLEGE,
        {
          p: "If you want your degree recognized in Egypt, add a third: ask the Supreme Council of Universities about that university by name.",
        },
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Sit down with your family and agree on what you can pay each year, in dollars.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "Decide if you'll want your degree recognized in Egypt. It changes which universities and subjects are safe to choose.",
            "Ask your school for your marks from Grade 9 on, in English.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
