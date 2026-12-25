// Getting into a U.S. university from Bangladesh. Sources and confidence: docs/search/guides/bangladesh.md
// and acceptance.md. No firm in a fraud case is named: the cases are accusations.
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

export const TEXAS_STATE =
  "https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/bangladesh.html";
export const HOUSTON =
  "https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/";
export const STUDENT_FILE = "https://www.bb.org.bd/mediaroom/circulars/fepd/sep302026fepd-140e.pdf";

export const BANGLADESH_GUIDE: Guide = {
  slug: "bangladesh",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Bangladesh | Karman Prep",
  description:
    "For HSC, English-version and A Level students in Bangladesh: chances, aid, the October HSC result, opening a student file, a calendar and the visa.",
  headline: "How to get into a U.S. university from Bangladesh",
  lede: "Your chances, who pays, how to handle an HSC result that comes in October, and how the money leaves legally. It's for students in any medium, and for their parents.",
  holds:
    "acceptance rates, aid, how to plan around the October HSC result, the student file at the bank, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Bangladesh",
  sections: [
    {
      id: "start",
      title: "Not only for English medium",
      blocks: [
        {
          p: "After HSC, almost everyone you know goes straight into coaching for BUET, medical or Dhaka University. If you say you're applying to the United States, someone will tell you it's only for English-medium students from Dhaka, or only for a master's.",
        },
        {
          p: "It isn't. [4,773 undergraduates from Bangladesh](https://opendoorsdata.org/wp-content/uploads/2026/12/OD_Bangladesh_Fact-Sheet-2026.pdf) were in the United States in 2025-26, 18% more than the year before. In 2023 a student from Notre Dame College in Dhaka [won a full scholarship to Northwestern](https://today.thefinancialexpress.com.bd/print/a-students-journey-to-top-us-university-from-nctb-curriculum-1692806245) after HSC, with a 99th percentile SAT score. It takes planning, though, because the U.S. calendar and the HSC calendar don't fit together well.",
        },
      ],
    },
    {
      id: "october",
      title: "The October problem",
      blocks: [
        {
          p: "U.S. classes start in August. HSC results came on October 16 in 2025, and on [October 31 in 2026](https://en.prothomalo.com/youth/education/hdjdl19opa). So if you take HSC in 2027, you'll be asked to start university before you have your result. What that means depends on where you are now.",
        },
        {
          points: [
            [
              "You passed HSC this October",
              "You're in the best position of anyone. You have a final result to send, and you can still apply for fall 2027. A gap of a few months after HSC is normal here, so just explain it in a sentence.",
            ],
            [
              "You'll take HSC in 2027",
              `Ask each university this, in writing, before you pay any fee: “My HSC result comes out in October. Can I start in August without it?” [Texas State](${TEXAS_STATE}) lets you finish your application without it. [Houston](${HOUSTON}) wants final results before you enroll. If the answer is no, ask to start in January, and ask if your scholarship would still be there.`,
            ],
            [
              "You're in class 11",
              "There's no date for HSC 2028 yet, and the government has talked about moving HSC to December. That could mean December 2027, just before your deadlines. Plan for both, and look again in the middle of 2027.",
            ],
            [
              "You're doing A Levels",
              "Cambridge results come in time. [Edexcel's come on August 12](https://qualifications.pearson.com/content/dam/pdf/Support/Information-manual/1-key-dates-2026-2027.pdf) in 2027, only days before many universities begin. If you can finish in the January series, you'll have them in March.",
            ],
          ],
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `We read the yearly reports of 40 U.S. universities, and none says how many students it admits from Bangladesh. The ${UC} does. For fall 2025, at least 69 students at schools in Bangladesh applied, and at least 37 got into one or more of its campuses. Berkeley took at least 5 of 49, and UCLA at least 5 of 33. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `If you're also thinking about the United Kingdom, [635 students in Bangladesh](${UCAS}) applied there by the usual route in 2025. Universities made offers on 59% of their applications, and 210 students were placed.`,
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
          p: "GPA-5 has become much rarer. In 2025, [69,097 students got it](https://en.prothomalo.com/youth/education/hdjdl19opa) when HSC results came out. In 2026 only 40,084 did. A reader in the United States is unlikely to know that. Your SAT score doesn't change like that from one year to the next, so it's easy for them to read.",
        },
        {
          p: `${WASHINGTON_AND_LEE} If you're in HSC or Alim, that means you. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "It can also stand in for something you don't have yet. While you wait for October, an SAT score is a finished result you can send today. It won't replace your marks, your essays or your teachers' words, but you can study for it, and you can take it again.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the test dates that miss HSC and Eid](/sat-prep/bangladesh#spw-taking).`,
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "cost",
      title: "Paying for it",
      blocks: [
        {
          p: "We found no full U.S. scholarship set aside for school students from Bangladesh. The real money comes from the universities themselves, so where you apply matters more than any scholarship list.",
        },
        NEED,
        {
          points: [
            ...NEED_LISTS,
            [
              "The Karsh scholarship at Duke",
              "[It covers](https://ousf.duke.edu/merit-scholarships/karsh-international-scholars-program/) tuition, housing, food and three summers, for about ten international students a year who need the money. There's no separate form, but you must ask for financial aid when you apply to Duke. You can't ask later.",
            ],
            scoreAwards("bangladesh"),
          ],
        },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "money",
      title: "The student file, and the papers you must never buy",
      blocks: [
        {
          p: `Tuition leaves Bangladesh legally through a student file at your bank. [Bangladesh Bank's rule](${STUDENT_FILE}) from September 2026 is clearer than most of what you'll hear:`,
        },
        {
          list: [
            "You don't need Bangladesh Bank's approval, and it sets no fixed dollar limit. The limit is the cost printed on your I-20.",
            "The bank can send up to one academic year at a time. After the first, it asks for your progress report, so poor grades can stop the money.",
            "Tuition goes straight to the university, or to a payment company named on your I-20 or admission letter. If an agent wants it in their own account, walk away.",
            "The file stays at one branch. You can move it with a written request, but choose one that's easy to reach.",
            "Take your admission letter, I-20, passport and certificates, with attested copies of the certificates. Ask your branch if it wants the visa first, because banks differ.",
            "Your bank can send a deposit early if the university's letter clearly asks for one.",
            "The SEVIS fee is more than the $300 many cards allow online, so ask your bank before the day you need to pay it.",
          ],
        },
        {
          p: "Some people will offer to show money your family doesn't have. In 2026 [reporters said](https://en.bonikbarta.com/bangladesh/Jvz2e3aLg5wvHKDF) bank staff were charging Tk 2 lakh to 5 lakh for false balances, which the central bank calls a crime. Don't do it. The U.S. Embassy says false documents can mean [a permanent ban](https://bdnews24.com/bangladesh/a4ab535e238c). Show what you really have, apply where aid covers the rest, and ask if your bank can give you a statement with a QR code.",
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Bangladesh",
      blocks: [
        {
          points: [
            [
              "Your marks",
              `If you're still studying, most want your SSC result and your college marks from class 11. If you've finished, send SSC and HSC. [Penn State](https://www.psu.edu/resources/international-students/credentials/bangladesh) wants your results from every attempt, so don't hide a subject you took again.`,
            ],
            [
              "GPA-5 isn't a 4.0",
              `Yours is out of 5, and the American one is out of 4. Report it the way it's printed. ${NO_GPA}`,
            ],
            [
              "“College” means something else",
              "On a U.S. form, your HSC college is your secondary school. If you enter it as a university, they may treat you as a transfer student.",
            ],
            [
              "One spelling of your name",
              "Check that your SSC, HSC, birth registration and passport all match. A correction at the board takes time, so look now.",
            ],
            [
              "Evaluations and attestation",
              "For your applications, don't pay for either until a university on your list asks. A few do. Your bank will want attested copies later. The [University of Southern Indiana](https://www.usi.edu/international/admissions/how-to-apply/equivalent-credentials) wants an outside evaluation of all records from Bangladesh, and says it's because of fraud.",
            ],
            [
              "If your college has no counselor",
              `${ANY_OFFICIAL} A principal or vice principal is a good choice. If you changed schools after SSC, you may need marks from both.`,
            ],
            ["Your teachers", TWO_TEACHERS],
            [
              "Your activities",
              `${ACTIVITIES} Giving tuition to younger students, helping during a flood or looking after your family's shop all belong there.`,
            ],
            [
              "English",
              `${ENGLISH_YEARS} English version may count too, so ask, and get a letter from your school. [Texas State](${TEXAS_STATE}) and [CUNY](https://www.cuny.edu/admissions/undergraduate/apply/secondary/) want a test from HSC students. If you studied in Bangla, plan on one.`,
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
          p: "There's no suggestion for this one, and nothing to memorize. The reader wants to hear from you: the bus ride you know by heart, what you argue about at the tea stall, the thing you taught yourself because nobody could teach you.",
        },
        {
          p: `Simple English is fine. Short sentences are better than borrowed ones. Read it aloud, and if it sounds like someone else, start that line again. Let a friend check the spelling, but don't let a consultancy write it. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This is for a student in class 11 or AS Level now, starting university in fall 2028. ${PATTERN}`,
        },
        {
          calendar: [
            [
              "This winter",
              "Take a practice SAT to find your starting score. Check the spelling on every certificate.",
            ],
            [
              "Spring 2027",
              "Take the SAT for the first time, on [the date that misses Eid and your exams](/sat-prep/bangladesh#spw-taking).",
            ],
            [
              "Summer 2027",
              "Choose 8 to 10 universities. Draft your main essay. Ask two teachers. Look again for the HSC 2028 date. If your result will come after August 2028, ask each university in writing if you can start without it.",
            ],
            ...APPLYING,
            [
              "May 1, 2028",
              "The last day to accept one offer. If you're in HSC, have the university's written yes about your result first.",
            ],
            AFTER_YES,
            ["The same week", "Ask your bank what it needs to open a student file."],
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "If you want to start in August 2027",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "If you passed HSC in October, send that result now. Get your letters and bank papers done by March 4, because offices are due to close for Eid from about March 5 to 12.",
        },
        {
          p: "If you'll take HSC in June, your exams will fall in the same weeks as the I-20, the interview and the student file. Starting in January 2028 or fall 2028, with a final result in your hand, may be the calmer plan. Most large scholarships are for fall, so ask before you choose January.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. In 2025, [about 7 in 10](${REFUSALS}) student visa applicants from Bangladesh were refused. Your family should know that before it spends money. Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. ${DEPOSIT}`,
        },
        {
          p: `You may also have heard about a visa bond of [up to $20,000](https://en.prothomalo.com/international/p5jzu3e6vp). [It isn't for students](https://en.prothomalo.com/youth/education/3cysek2u8z). It's for people on visitor visas, so a parent who wants to travel with you could be asked for one. Nobody should pay a bond before the interview. On the day we checked, Bangladesh wasn't on the [U.S. travel ban list](${TRAVEL_BAN}).`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Interviews are at the U.S. Embassy in Dhaka.** If you live in Sylhet, Chattogram, Rajshahi or Khulna, plan the trip.",
            "**Bring real proof of money,** the same as you showed the university.",
            SOCIAL_MEDIA,
            FOUR_YEARS,
            "**Rules change quickly.** Read the [U.S. Embassy's page](https://bd.usembassy.gov/visas/) before you pay for anything.",
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "EducationUSA is the U.S. government's advising service. It works from the American Center and the EMK Center in Dhaka, with help in Chattogram and Rajshahi. Many of its sessions are free, but some services may have a fee, so ask first. [Its events are listed](https://bd.usembassy.gov/educationusa-upcoming-events/) on the embassy's site.",
        },
        ...AGENTS,
        {
          p: "In July 2026, police in Dhaka arrested the owner of a consultancy [accused of taking about Tk 15.5 crore](https://www.tbsnews.net/bangladesh/crime/education-consultancy-owner-2-others-arrested-over-tk155cr-overseas-study-scam) from some 350 students. A smart office and a wall of photos prove nothing. Write to the university at the address on its own website, and ask if it works with that agent.",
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
            "Sit down with your family and agree on what you can really pay each year.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "If your HSC result isn't out, email each one the October question.",
            "Compare the spelling of your name on every certificate and your passport.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
