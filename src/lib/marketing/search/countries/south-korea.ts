// South Korea. Sources and confidence: docs/search/south-korea.md and docs/search/south-korea-local.md. Every fact
// here was read a second time on the university's, the ministry's or College Board's own page on December 27, 2026.
// No Korean university prints an SAT score, so this page has no list of scores at home: it has who each SAT route
// in Korea is for, what the SAT counts as there, the code and the deadline. The routes at Yonsei, Korea University
// and KAIST are for Koreans schooled abroad or for foreign citizens: no line may let a score look like the door of a
// Korean citizen schooled in Korea. Every date is from the guides for 2027 entry, and says so.
import type { Country } from "./types";
import { SOUTH_KOREA_KO } from "./south-korea.ko";

const YONSEI_OVERSEAS =
  "https://admission.yonsei.ac.kr/seoul/upload/guide/20260529223906M8G4UJ.PDF";
const YONSEI_INTL =
  "https://www2.yonsei.ac.kr/entrance/2027/intl/2027_3_docu/2027_3_intl_plan_eng.pdf";
const KOREA_UNIV = "https://oia.korea.ac.kr/_attach/file/2026/08/lpZzpFXiuEfpfIZPBrYB.pdf";
const KAIST =
  "https://admission.kaist.ac.kr/wz/api/common/files/view/intl-undergraduate/pdf/Admissions_Guide_for_2027_admission.pdf";
const UTAH = "https://asiacampus.utah.edu/apply/freshman-students/";
const MASON =
  "https://masonkorea.gmu.edu/future-students/https-masonkorea-gmu-edu-future-students-apply-now/apply-now";
const CSAT = "https://www.korea.kr/briefing/pressReleaseView.do?newsId=156692078";
const DATES = "https://satsuite.collegeboard.org/sat/dates-deadlines";

/** The test days College Board calls anticipated for fall 2027 (read on its dates page, December 27, 2026), and
 *  the CSAT's day, from the Ministry of Education. countries.test.ts keeps the first with src/lib/sat-dates-static.ts. */
export const KOREA_EXPECTED_SATS = [
  "2027-08-28",
  "2027-09-18",
  "2027-10-09",
  "2027-11-06",
  "2027-12-04",
] as const;
export const CSAT_DAY = "2027-11-18";

export const SOUTH_KOREA: Country = {
  slug: "south-korea",
  name: "South Korea",
  door: "Who each SAT route in Korea is for, its code and deadline, and the test dates around the CSAT",
  zone: "Asia/Seoul",
  city: "Seoul",
  cityIn: "서울",
  checked: "2026-12-27",
  en: {
    title: "The SAT in South Korea: who it is for and when | Karman Prep",
    description:
      "For students in South Korea: who each SAT route at Yonsei, Korea University, KAIST and Songdo is for, each code and deadline, test dates around the CSAT, and center fees.",
    headline: "SAT prep in South Korea",
    lede: "No Korean university's page that we read prints an SAT score, so this page can't tell you what score gets you in at home. It can tell you who each SAT route in Korea is for, each code and deadline, the test dates around the CSAT (수능), and the 5 test centers that charge $24 more.",
    goes: {
      headline: "Where is your SAT score going?",
      intro: "Pick one. Each has its own rule on who may apply, its own code and its own deadline.",
      labels: {
        who: "Who it is for",
        sat: "What the SAT counts as",
        code: "Where to send it",
        by: "The deadline",
        last: "The last SAT before it",
      },
      expected: "expected",
      exam: "CSAT (수능)",
      expectedDays: KOREA_EXPECTED_SATS,
      examDay: CSAT_DAY,
      choices: [
        {
          label: "A university abroad",
          who: "Any student at any school in Korea. Each university abroad sets its own rules.",
          sat: "The lists under this box show the scores of the students that real programs admitted. Type your score there to see how far each one is.",
          code: "Each university has its own College Board code. You choose them when you send your scores.",
          by: "If next year follows this year's pattern, most early deadlines in the United States fall between November 1 and 15, 2027, and most regular ones between January 1 and 15, 2028.",
          last: {
            day: "2027-10-09",
            before: "Before most early deadlines",
            after: "Regular deadlines only",
            text: "In your last year of high school (고\u20603), the August test, expected on August 28, leaves 82 days before the CSAT on November 18. The November test, expected on November 6, leaves 12.",
          },
          links: [
            ["College Board's test dates", DATES],
            ["The CSAT's date, from the Ministry of Education", CSAT],
          ],
        },
        {
          label: "A U.S. campus in Songdo",
          who: "Korean and international students, at the U.S. universities on the Incheon Global Campus. The University of Utah Asia Campus asks international students, meaning non-Korean citizens, to apply by its priority deadline because a visa takes time.",
          sat: "At Utah Asia Campus, an SAT Reading and Writing score of 510 or higher is one of the proofs of English it accepts. George Mason University Korea uses the SAT scores you report yourself for its first admission and scholarship decisions.",
          code: "Utah Asia Campus: 4853. George Mason Korea's page prints no code: it wants the official scores before the first day of classes.",
          by: "Utah Asia Campus printed no dates for 2028 when we checked. George Mason Korea's page printed no deadline at all.",
          now: {
            text: "For fall 2027, Utah Asia Campus takes freshman applications until April 1, 2027. Its priority deadline, which also gives priority for scholarships, is February 15, 2027.",
            until: "2027-04-01",
          },
          last: {
            day: "2027-03-06",
            before: "Before Utah's April 1 deadline",
            after: "After it",
            text: "March 6 is the only SAT before April 1. College Board's dates page gives no day for the scores, so ask Utah Asia Campus whether a March score reaches it in time.",
          },
          links: [
            ["University of Utah Asia Campus", UTAH],
            ["George Mason University Korea", MASON],
          ],
        },
        {
          label: "Yonsei, as a Korean schooled abroad",
          who: "The overseas Korean track (재외국민 특별전형). For the 3-year group, a parent worked abroad for 1,095 days or more in total while you did at least 3 years of middle and high school there, one full high school year among them. For the 12-year group, you did all of primary, middle and high school abroad. Years at a school in Korea don't count toward either.",
          sat: "One of the test results you may add to your file, sent as an official score report. The guide prints no minimum score. Only scores earned while you were in high school count.",
          code: "9893",
          by: "For March 2027 entry, the official score had to reach Yonsei by 5 p.m. Korea time on July 9, 2026, the day after applications ended. The guide for March 2028 entry wasn't out when we checked.",
          last: {
            day: "2027-06-05",
            before: "Before July 9, last year's date",
            after: "After it",
            text: "If the date repeats in 2027, June 5 is the last SAT before it. That is our arithmetic from last year's date, not Yonsei's rule.",
          },
          links: [
            ["Yonsei's guide for the overseas Korean track, March 2027 entry", YONSEI_OVERSEAS],
          ],
        },
        {
          label: "Yonsei, Korea University or KAIST, as a foreign citizen",
          who: "Foreign citizens only. At Yonsei and Korea University both parents must be foreign citizens too. Anyone who holds Korean citizenship, a dual citizen included, can't apply on these tracks at any of the 3.",
          sat: "KAIST asks for at least one official test score, and the SAT is one of the tests it names. At Yonsei and Korea University the SAT is one of the test results you may put in your file. None of the 3 prints a minimum score.",
          code: "Yonsei: 9893. Korea University's guide prints 5443 beside College Board. KAIST: 4433, and it says a score report can take 1 to 2 weeks to arrive.",
          by: "For 2027 entry, Korea University wanted papers sent by post by September 7, 2026, Yonsei by September 30, 2026, and KAIST's early round ended on October 22, 2026. The guides for 2028 entry weren't out when we checked.",
          now: {
            text: "KAIST's regular round for fall 2027 ends on January 14, 2027 at 6 p.m. Korea time, before any SAT of 2027.",
            until: "2027-01-14",
          },
          last: {
            day: "2027-08-28",
            before: "Before September 7, the earliest of last year's dates",
            after: "After it",
            text: "If those dates repeat, June 5 is the last SAT that leaves weeks to spare. The August test, expected on August 28, is 10 days before September 7, and a score report takes time to arrive.",
          },
          links: [
            ["Yonsei's international guide", YONSEI_INTL],
            ["Korea University's international guide", KOREA_UNIV],
            ["KAIST's international guide", KAIST],
          ],
        },
        {
          label: "A Korean university, from a high school in Korea",
          who: "Korean citizens at a high school in Korea who apply in the early round (수시) or the regular round (정시).",
          sat: "The SAT routes we read at Korean universities are the others in this list: for Koreans schooled abroad, for foreign citizens, and at the U.S. campuses in Songdo. No score on this page opens Yonsei, Korea University or KAIST for a Korean citizen schooled in Korea.",
          by: "The CSAT is on Thursday, November 18, 2027.",
          last: {
            text: "For you the SAT is the test for universities abroad and for Songdo. If you apply there as well, the March, May and June tests are all more than 5 months before the CSAT.",
          },
          links: [["The CSAT's date, from the Ministry of Education", CSAT]],
        },
      ],
      note: "A mark says only that a test day comes before a deadline. College Board's dates page gives no day for the scores, so leave room for a score report to arrive. An expected day is one College Board has announced without taking registrations yet.",
    },
    use: {
      headline: "What universities in Korea do with an SAT score",
      list: [
        {
          name: "Yonsei University: overseas Korean track (재외국민 특별전형)",
          rule: "For Korean citizens schooled abroad. Its guide for March 2027 entry lists SAT, ACT, AP, IB, TOEFL and IELTS results as papers you may add, sent as official score reports, and counts only scores earned in high school. It prints no minimum score. The 3-year group had 71 places: papers first, with 3 candidates for each place going on to an interview, then papers 70% and the interview 30%. The 12-year group is decided on papers alone.",
          url: YONSEI_OVERSEAS,
        },
        {
          name: "Yonsei University: international track",
          rule: 'Its guide for 2027 says: "Applicants and both of their parents must hold a non-Korean nationality." A dual citizen with Korean nationality can\'t apply on it. The guide names the SAT among the standardized tests it reads, wants official scores, and prints no minimum.',
          url: YONSEI_INTL,
        },
        {
          name: "Korea University: international track",
          rule: "The applicant and the parents must be foreign citizens, and any Korean citizenship rules an applicant out. The SAT is one of up to 10 extra papers you may add, beside ACT, A-Level, AP and IB results. No minimum is printed. Scholarships follow the admission ranking: the top admitted student in each academic track gets full tuition for 8 semesters, the Anam Global Scholarship.",
          url: KOREA_UNIV,
        },
        {
          name: "KAIST: international undergraduate admission",
          rule: 'Foreign citizens only: a Korean citizen, a dual citizen included, can\'t apply as an international student. Its guide says "Applicants must submit at least one official test score", and names the SAT, ACT, AP, IB, A-Level and national exams. It prints no minimum and strongly encourages scores that show strength in math and science. It also says all international students receive full financial support, tuition and living expenses.',
          url: KAIST,
          now: {
            text: "The regular round, for fall 2027, ends on January 14, 2027 at 6 p.m. Korea time.",
            until: "2027-01-14",
          },
        },
        {
          name: "University of Utah Asia Campus (Songdo)",
          rule: "An SAT Evidence-Based Reading and Writing score of 510 or higher is one of the proofs of English it accepts, and an ACT English score of 18 is another. Students taught at home, and graduates of U.S. high schools that aren't accredited, must send SAT or ACT scores. Students who apply by the priority deadline come first for its scholarships.",
          url: UTAH,
          now: {
            text: "For fall 2027 the priority deadline is February 15, 2027, and the final one for freshmen is April 1, 2027.",
            until: "2027-04-01",
          },
        },
        {
          name: "George Mason University Korea (Songdo)",
          rule: "It uses the SAT or ACT scores you report yourself for its first admission and scholarship decisions. The official scores, sent by the testing agency, are due before the first day of classes, and a decision can change when they arrive. Its page prints no scores, no code and no deadlines.",
          url: MASON,
        },
      ],
      ask: "Every date here is from the guides for 2027 entry: the ones for 2028 weren't out when we checked. SUNY Korea's site could not be read, and we did not read Seoul National University's guide. Read each university's new guide before you register for a test.",
    },
    money: [],
    school: {
      headline: "Sending your score: codes and rules",
      items: [
        [
          "Yonsei University",
          "Code 9893, on both tracks. The overseas Korean track counts only scores earned while you were in high school.",
        ],
        ["Korea University", "Its guide prints 5443 beside College Board, and 2935 beside ACT."],
        [
          "KAIST",
          "Code 4433, for SAT and AP score reports. It says a report can take 1 to 2 weeks to reach it after the testing agency sends it.",
        ],
        ["University of Utah Asia Campus", "Code 4853."],
        [
          "George Mason University Korea",
          "You report your own scores first. The official ones are due before the first day of classes.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in South Korea",
      clash: {
        "2027-03-06":
          "More than 8 months before the CSAT on November 18. 32 centers were listed, the most of the 3 dates.",
        "2027-05-01":
          "19 centers were listed, 13 fewer than in March. None of the 5 centers that add $24 was among them.",
        "2027-06-05":
          "The last SAT before July 9, the day Yonsei's overseas Korean track wanted scores by in 2026. In Busan, the only center listed adds $24.",
      },
      best: {
        text: "In your second year of high school (고\u20602), any of these 3 dates gives you a first score well before the year of the CSAT. In your last year (고\u20603), if you apply abroad too, the August test, expected on August 28, leaves 82 days before the CSAT on November 18.",
        until: "2027-06-05",
      },
      centers:
        "College Board listed 32 test centers in South Korea for March 2027, 19 for May and 25 for June. Seoul had 8, 5 and 7 of them. Busan had 2 in March and 1 in May and in June. None was listed in Daejeon or Ulsan. The Korean-American Educational Commission, in the Fulbright building in Mapo-gu, Seoul, was a center on all 3 dates.",
      cities: [
        "Seoul",
        "Incheon and Songdo",
        "Busan",
        "Daegu",
        "Gwangju",
        "Jeonju",
        "Jeju (Seogwipo)",
        "Yongin and Seongnam",
      ],
      pay: "At 5 centers the SAT costs $135, because they add $24. College Board's list for August 2026 to June 2027 names them as: YBM Language Inst Seomyeon Center, in Busan, and in Seoul Gangnam Edu Training Ctr-YBM the Biz, GECE Convention, Lexis Korea and Seoul Hoseo Practical Training Coll. On the day we checked, the first 2 and Lexis Korea were centers in March and in June. The fee is charged in U.S. dollars, so your card's bank sets what it comes to in won.",
      id: "Bring a valid passport, or your Korean national ID card (주민등록증). Korea is one of the countries where College Board accepts nothing else, apart from a U.S. military Common Access Card, so a school ID won't get you in. It has to be the original, not a copy or a picture on your phone, and your name must match your admission ticket.",
    },
    questions: [
      [
        "Can I get into Yonsei, Korea University or KAIST with an SAT score?",
        "Only on the tracks named on this page, and each has its own rule on who may apply. Yonsei's overseas Korean track is for Korean citizens schooled abroad. The international tracks at Yonsei, Korea University and KAIST are for foreign citizens, and a dual citizen with Korean nationality can't use them. None of them prints a score, so no number here can tell you that you're in.",
      ],
      [
        "What SAT score do universities in Korea want?",
        "None of the guides we read prints a minimum, a range or an average. The one number we found on a campus in Korea is at the University of Utah Asia Campus: 510 in Reading and Writing, as proof of English. For scores by program, use the lists of universities abroad at the top of this page.",
      ],
      [
        "Which SAT is the last one before the CSAT?",
        "The CSAT is on Thursday, November 18, 2027. College Board expects an SAT on November 6, 12 days before it, and one on October 9, 40 days before it. Both are expected dates: registration for them hadn't started when we checked.",
      ],
      [
        "Does every test center in Korea cost the same?",
        "No. The SAT costs $111 at most centers and $135 at the 5 that add $24. When you register, check the name of your center against the list under Paying for it.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "EducationUSA, the U.S. Department of State's advising network, has its center at the Korean-American Educational Commission (Fulbright) in Mapo-gu, Seoul. Its advisors help students look into universities in the United States.",
      link: ["EducationUSA at Fulbright Korea", "https://www.fulbright.or.kr/en/kaec/"],
    },
    checked: "Checked on December 27, 2026.",
  },
  ko: SOUTH_KOREA_KO,
};
