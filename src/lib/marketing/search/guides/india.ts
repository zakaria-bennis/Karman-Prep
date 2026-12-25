// Getting into a U.S. university from India. Sources and confidence: docs/search/guides/india.md and
// acceptance.md. Tax and loan facts are for the financial year that ends on March 31, 2027.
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
  PATTERN,
  REFUSALS,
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

export const PURDUE = "https://admissions.purdue.edu/become-student/international/";
export const ILLINOIS = "https://admissions.illinois.edu/india-application-help/";

export const INDIA_GUIDE: Guide = {
  slug: "india",
  updated: "2026-12-24",
  title: "Get into a U.S. university from India | Karman Prep",
  description:
    "For Class 11 and 12 students in India: acceptance rates, which marks to send, aid, education loans, the tax on sending money abroad, a calendar and the visa.",
  headline: "How to get into a U.S. university from India",
  lede: "Your real chances, which marks to send, how families pay, and how to fit it all around boards and JEE. It's for students in Class 11 and 12, and for their parents.",
  holds:
    "acceptance rates, which board marks to send, aid, education loans, the tax on sending money abroad, a calendar around boards and JEE, and the visa",
  door: "Applying to the United States? Read our guide for students in India",
  sections: [
    {
      id: "start",
      title: "When everyone else is preparing for JEE",
      blocks: [
        {
          p: "Your school knows boards. Your coaching center knows JEE and NEET. Then you say you want to apply to the United States, and nobody is sure what to tell you. You search online, and most of the advice turns out to be for master's students.",
        },
        {
          p: "There's a reason for that. In 2025-26, [339,435 students from India](https://opendoorsdata.org/wp-content/uploads/2026/11/Open-Doors-Data-Press-Release_2026.pdf) were in the United States, and only 39,711 of them were undergraduates. This guide is for that smaller group: students going straight from Class 12.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `We read the yearly reports of 40 U.S. universities, and none says how many students it admits from India. The ${UC} does. For fall 2025, at least 3,198 students at schools in India applied, and at least 1,915 got into one or more of its campuses. The two most famous are far harder: Berkeley and UCLA each admitted [about 6% of all their international applicants](https://www.ucop.edu/institutional-research-academic-planning/_files/factsheets/2025/admissions-table-1a.pdf). To apply, you need [average marks above 60](https://admission.universityofcalifornia.edu/admission-requirements/international-applicants/applying-for-admission/freshman-requirements-country.html) in your Class 10 and Class 12 boards. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `If you're also thinking about the United Kingdom, [11,260 students in India](${UCAS}) applied there by the usual route in 2025. Universities made offers on 60% of their applications, and 3,755 students were placed. At Cambridge, [370 applied and 38 got an offer](${CAMBRIDGE}).`,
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
          p: "India has CBSE, ISC and a board for almost every state, and 92% doesn't mean the same thing in each. Not every admissions officer knows which one is stricter. Your SAT score is read the same way whichever board you're in.",
        },
        {
          p: `It matters even more if you took commerce or humanities. [Purdue](${PURDUE}) asks for four years of math and three of lab science, and it knows that's hard to show from those streams. It strongly encourages those students to take the SAT or ACT, to show their math ability.`,
        },
        {
          p: `${WASHINGTON_AND_LEE} That includes you if you're on CBSE, ISC or a state board. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "A score won't replace your marks, your essays or your teachers' words. But your Class 10 result is already printed, and your SAT score isn't. You can study for it alongside boards, because much of the math is the same, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the scores each program looks for](/sat-prep/india), including some universities at home.`,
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
              "The Tata Scholarship at Cornell",
              "It's for students from India who are admitted to Cornell and need aid, and it helps about 20 at a time. There's no separate form. [You have to apply for financial aid](https://admissions.cornell.edu/how-to-apply/first-year-applicants) when you apply for admission, or you won't be considered.",
            ],
            scoreAwards("india"),
          ],
        },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
        {
          p: "Some famous scholarships won't help you yet. [Inlaks](https://inlaksfoundation.org/opportunities/scholarship/), [J N Tata](https://jntataendowment.org/) and [K C Mahindra](https://www.kcmet.org/what-we-do-Scholarship-Grants.aspx) are for people who already have a degree. Save them for your master's.",
        },
      ],
    },
    {
      id: "money",
      title: "Loans, and sending money abroad",
      blocks: [
        {
          p: "A lot of what's online about this is out of date. These are the rules for the financial year that ends on March 31, 2027.",
        },
        {
          points: [
            [
              "How much you can send",
              "Each person can send up to $250,000 in a financial year. For studies, a bank can [send more than that](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=10192) if the university's estimate is higher. Whoever sends the money needs a PAN card.",
            ],
            [
              "The tax your bank collects",
              "It's called TCS. For studies it's now [2%, and only on the part above ₹10 lakh](https://www.idfcfirst.bank.in/content/dam/idfcfirstbank/pdf/TCS-Details.pdf) that a person sends in a year. Older pages say 5%. If the money comes from an education loan from a bank, it's zero. You can claim TCS back in your income tax return, but the bank takes it on the day, so have it ready.",
            ],
            [
              "Tell the bank it's for education",
              "For most other purposes the tax is 20%, so check what the form says before you sign it.",
            ],
            [
              "Education loans",
              "As one example, [State Bank of India](https://sbi.bank.in/web/personal-banking/loans/education-loans/global-ed-vantage-scheme) lends up to ₹3 crore for study abroad, and can approve it before you have a visa. It usually wants property or savings as security, but for a list of selected universities it lends up to ₹50 lakh without any. Interest builds up while you study and is added to the loan, and you start paying six months after the course ends. Compare a few banks.",
            ],
            [
              "What won't pay for the U.S.",
              "[PM-Vidyalaxmi](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jul/doc2026729936401.pdf) doesn't cover universities abroad, whatever some websites say.",
            ],
          ],
        },
        {
          p: "Before you sign a loan, ask what you'd owe if the visa is refused after money has been sent. A loan can run for 15 years, so the whole family should hear the answer.",
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in India",
      blocks: [
        {
          p: `Universities don't agree on this, so read each one's page for India. [Purdue](${PURDUE}) wants your school marks from Class 9 to 11. [Illinois](${ILLINOIS}) says not to report your school's internal marks at all.`,
        },
        {
          points: [
            [
              "Your marks",
              `Most want your Class 10 board result and your Class 11 school marks. [Georgia Tech](https://admission.gatech.edu/international/first-year) also strongly recommends predicted Class 12 marks, and those come from your school, not from the board. ${NO_GPA}`,
            ],
            [
              "Class 9 and 11 count",
              "At home, most people look at Class 10 and Class 12. Some U.S. universities read every year from Class 9. If you're in Class 11, your finals this spring matter.",
            ],
            [
              "DigiLocker copies",
              "We found no U.S. university that says it accepts them as official. Ask if a DigiLocker copy is enough, or if your school has to send the marksheet.",
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} A principal, vice principal or class teacher can do it. Your coaching center can't. [Northeastern](https://admissions.northeastern.edu/application-information/required-materials/) refuses marks sent by a consultant or by your family.`,
            ],
            [
              "If you're in a “dummy school”",
              "You'll need letters from teachers who know you, and a school that will send your records. If you only go there on paper, nobody can write that letter. [CBSE](https://www.cbse.gov.in/cbsenew/documents/Strict_Compliance_attendance_Eligibility_05082025.pdf) also wants 75% attendance before you take the boards.",
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} Teaching a younger cousin, running the sound at a festival or helping with the family accounts all belong there. JEE preparation takes real time too, so say so.`,
            ],
            [
              "English",
              `An English-medium school helps, but it doesn't settle this everywhere. ${ENGLISH_YEARS} [UT Austin](https://admissions.utexas.edu/info-for/international-students/) doesn't ask students from India for one. [USC](https://admission.usc.edu/prospective-students/how-to-apply/international-students/) wants proof from everyone whose first language isn't English, but 650 in SAT Reading and Writing counts.`,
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
          p: "Nobody ranks this one. After years of papers with one right answer, that can feel strange. The reader wants to know what you're like, so choose something small and true: the day you stopped enjoying a subject, the argument you still think about, the thing you'd do on a Sunday with no classes.",
        },
        {
          p: `Your marks are already on another page, so leave them out. Read it aloud, and if it sounds like a speech, make it sound like you. A friend can check your spelling, but nobody else should write it. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This is for a student in Class 11 now, starting university in fall 2028. The hard part is that U.S. deadlines fall just as pre-boards and JEE Main begin, so the plan is to finish your essays before December. ${PATTERN}`,
        },
        {
          calendar: [
            [
              "This winter",
              "Take a practice SAT to find your starting score. Ask your school if it writes predicted marks.",
            ],
            [
              "March 2027",
              "Do well in your Class 11 finals. Get your passport and PAN card ready.",
            ],
            [
              "May or June 2027",
              "Take the SAT for the first time. [See which date misses your exams](/sat-prep/india#spw-taking).",
            ],
            [
              "Summer 2027",
              "Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING,
            [
              "April 2028",
              "If you need a loan, get the bank's sanction letter now. The university will want proof of money before it sends your I-20.",
            ],
            [
              "Around April 30, 2028",
              "ISC results, if they come when they did in [2026](https://www.onmanorama.com/news/india/2026/04/30/icse-isc-results-exams-2026.html).",
            ],
            [
              "May 1, 2028",
              "The last day to accept one offer. CBSE results may come after it: in 2026 they came on [May 13](https://www.cbse.gov.in/cbsenew/documents/Press_Release_revl_21062026.pdf).",
            ],
            AFTER_YES,
            [
              "When your results come",
              "Have them sent at once. If your marks drop, write to the admissions office before it writes to you.",
            ],
          ],
        },
        {
          p: "An offer still depends on your final marks. Read the letter for the lowest marks it will accept, and take your boards as seriously as you would have without it.",
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "If you're in Class 12 now",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "JEE Main starts on January 20 and CBSE boards on February 16, so send January and February applications before mid-January if you can. Most large scholarships close by February too.",
        },
        {
          p: "You'd have to answer a U.S. offer by May 1, before JEE Advanced on May 23. If you want to keep both doors open, ask first if you'd get your deposit back.",
        },
        {
          p: "Waiting a year is also a real choice. It gives you time for a better score, a better list and every scholarship deadline. Some universities ask for an English test after a gap year, so check.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. In 2025, [about 6 in 10](${REFUSALS}) student visa applicants from India were refused, up from [just over a third](https://www.deccanherald.com/education/indian-student-arrivals-in-us-fall-39-in-august-amid-tighter-visa-checks-4192288) in 2023. That counts master's students too, and we found no number for undergraduates alone. Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**The wait depends on the city.** In late November 2026 it was [under 15 days in New Delhi](https://www.business-standard.com/immigration/us-visa-wait-15-days-for-students-9-months-for-tourists-in-delhi-126120200555_1.html), about a month in Chennai and Hyderabad, and three months or more in Kolkata and Mumbai. Those are winter numbers. In October New Delhi's wait was three months, and in July 2026 students [reported trouble getting appointments](https://news.webindia123.com/news/articles/World/20260709/4472655.html) at all. Don't wait for your Class 12 results to book.",
            "**You'll have two appointments:** one for fingerprints and a photo, then the interview. [This fact sheet](https://educationusa.in/wp-content/uploads/2026/04/Visa-Fact-Sheet.pdf) lists what to bring.",
            "**Bring proof of money.** If it's a loan, bring the bank's sanction letter.",
            SOCIAL_MEDIA,
            FOUR_YEARS,
            `**Rules change quickly.** On the day we checked, India wasn't on the [U.S. travel ban list](${TRAVEL_BAN}). Read the [U.S. Embassy's page](https://in.usembassy.gov/visas/) before you pay for anything.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "[EducationUSA India](https://educationusa.in/about-us/) is the U.S. government's advising service. It has centers in New Delhi, Chennai, Kolkata and Hyderabad, and an adviser in Mumbai. Its [sessions on choosing a university, funding and visas](https://educationusa.in/about-us/meet-the-team/) are free, online and in person. A private appointment may have a fee, so ask first.",
        },
        ...AGENTS,
        {
          p: "It has gone wrong for students here. In 2025 a student from Telangana was [sent back from the United States and arrested](https://www.tribuneindia.com/news/diaspora/us-visa-fraud-telangana-student-deported-consultancy-firm-head-held). Police also arrested the head of the consultancy accused of giving him forged certificates.",
        },
        CHECK_THE_COLLEGE,
        {
          p: "Then do a third: look for a real campus, real teachers and real classes. In 2019 India's embassy in Washington [warned students](https://indianembassyusa.gov.in/ArchivesDetails?id=24855) after some enrolled in fake universities that U.S. investigators had set up.",
        },
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Sit down with your family and agree on what you can pay each year, with and without a loan.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "Open each one's page for India and note which marks it wants.",
            "Ask your school who would send your records and write about you.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
