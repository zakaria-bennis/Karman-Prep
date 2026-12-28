// China. Sources and confidence: docs/search/china.md and docs/search/china-local.md. Every fact here was read a
// second time at its source on December 27, 2026. The page is about a trip: College Board's center search lists no
// test center on the Chinese mainland, so it opens with the centers in Hong Kong and Macau (china-trip.ts), and
// then shows what a score opens nearby. Three things it never does: say why no center is listed (College Board
// doesn't), say which document a student from the mainland must show (its two rules don't settle it), or let a
// number at a Hong Kong university look like a Gaokao candidate's way in. HKU's numbers are its "expected lower
// boundary", each printed beside a set of AP exams: the note under each row gives that line as HKU prints it.
import { CHINA_ZH } from "./china.zh";
import { CHINA_TRIP } from "./china-trip";
import type { Country } from "./types";

const HKU =
  "https://admissions.hku.hk/sites/default/files/2026-09/HKU-International-Admissions-Information-2027.pdf";
const HKUST =
  "https://join.hkust.edu.hk/admissions/international-qualifications?general_requirement=All";
const CUHK =
  "https://admission.cuhk.edu.hk/application/overseas-other-qualifications-non-local-international-team/requirements/";
const DKU = "https://admissions.dukekunshan.edu.cn/en/test-optional-policy/";
const NYU_SHANGHAI = "https://shanghai.nyu.edu/page/how-apply";
const POLICIES =
  "https://satsuite.collegeboard.org/sat/registration/international-testing/policies";

/** What every HKU number is, said under each row beside its own line of AP exams. */
const BOUNDARY =
  "HKU calls this an expected lower boundary for 2027 entry, and says that beating it is not a guarantee of admission.";

export const CHINA: Country = {
  slug: "china",
  name: "China",
  door: "Hong Kong and Macau test centers by date, and HKU's SAT scores by program",
  zone: "Asia/Shanghai",
  city: "Beijing",
  cityIn: "北京",
  checked: "2026-12-27",
  trip: CHINA_TRIP,
  en: {
    title: "SAT from China: Hong Kong and Macau centers | Karman Prep",
    description:
      "For students in mainland China: where the SAT seats are in Hong Kong and Macau, which centers add $24, and the scores HKU, HKUST and CUHK print for 2027.",
    headline: "SAT prep in China",
    lede: "College Board lists no SAT test center on the Chinese mainland, so students there travel to Hong Kong or Macau, both Special Administrative Regions of China. See where the seats are on each date, which centers add $24, and what a score opens at universities nearby.",
    trip: {
      headline: "Where the seats are",
      text: "Pick a test date to see every center College Board lists in Hong Kong and in Macau, which of them add its $24 test center fee, and which showed no seat on the day we read the list.",
      pick: "Test date",
      places: { hongkong: "Hong Kong", macau: "Macau" },
      venues: "Centers",
      rooms: "Rooms",
      full: "Rooms with no seat",
      seats: "Seats shown",
      noSeat: "No seat shown",
      someSeats: "No seat in {full} of {rooms} rooms",
      roomsAt: "{rooms} rooms",
      fee: "Adds $24",
      noFee: "Not on the $24 list",
      feeAll:
        "Every center here is on College Board's list of centers that add $24, so the SAT costs $135.",
      feeSome:
        "At a center marked “Adds $24” the SAT costs $135. The others were not on College Board's list of centers that add the fee when we read it, and it says to contact the test center for the latest.",
      feeNone:
        "No center here was on College Board's list of centers that add $24 when we read it. It says to contact the test center for the latest.",
      read: "College Board's center search, read on {day}.",
      after:
        "A seat can go, or come back, within a day, so take the seat marks as a hint and search again before you book travel.",
      act: "A trip is a lot to spend on a first try. Find your score at home first:",
    },
    home: {
      label: "Hong Kong and the mainland",
      how: "The HKU numbers are what its 2027 booklet calls an expected lower boundary: an SAT score printed beside a set of AP exams, for a student with an American-style diploma. They are not cutoffs. A bar with two ends is the middle half of a class, at HKUST and at Duke Kunshan. The two 1190s are minimums to apply. A student who sits the Gaokao applies to these universities by another route, and none of these numbers is for that route.",
      programs: [
        {
          at: "HKU",
          name: "International Business and Global Management",
          least: 1560,
          note: `HKU prints this as 4 AP subjects at grade 5 with SAT 1560, or 7 AP subjects at grade 5. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Quantitative Finance; BBA (Law) and LLB",
          least: 1520,
          note: `HKU prints this as 4 AP subjects at grade 5 with SAT 1520, or 6 AP subjects at grade 5. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Medicine (MBBS)",
          least: 1500,
          note: `HKU prints this as 6 AP subjects at grade 5 with SAT 1500, and gives no second line for this program. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "BBA; Economics and Finance",
          least: 1500,
          note: `HKU prints this as 4 AP subjects at grade 5 with SAT 1500, or 6 AP subjects at grade 5. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Law (LLB); Psychology",
          least: 1500,
          note: `HKU prints this as 3 AP subjects at grade 5 with SAT 1500, or 5 AP subjects at grade 5. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Engineering: civil, mechanical, computer, electrical",
          least: 1500,
          note: `HKU prints this as 3 AP subjects at grade 4 with SAT 1500, or 3 AP subjects at grade 4 and 2 more at grade 3. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Social Sciences",
          least: 1460,
          note: `HKU prints this as 3 AP subjects at grade 4 with SAT 1460, or 5 AP subjects at grade 4. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Science; Computing and Data Science",
          least: 1400,
          note: `HKU prints this as 3 AP subjects at grade 5 with SAT 1400, or 3 AP subjects at grade 5 and 2 more at grade 4. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "HKU",
          name: "Arts; Architectural Studies; Nursing",
          least: 1380,
          note: `HKU prints this as 3 AP subjects at grade 3 with SAT 1380, or 5 AP subjects at grade 3. ${BOUNDARY}`,
          url: HKU,
        },
        {
          at: "Duke Kunshan",
          name: "International students admitted, Class of 2029",
          range: [1510, 1540],
          note: "Duke Kunshan gives this as the middle half of the SAT scores of the international students it admitted to the Class of 2029. Its international pages don't say how an applicant from the Chinese mainland is assessed, so ask Duke Kunshan which rules are yours.",
          url: DKU,
        },
        {
          at: "HKUST",
          name: "The middle half of its 2026 intake",
          range: [1480, 1540],
          note: "HKUST prints this as the mid 50% score range of its 2026 intake, for the whole university and not by program. Its page doesn't say whether these students were admitted or enrolled.",
          url: HKUST,
        },
        {
          at: "HKUST",
          name: "Minimum to apply",
          least: 1190,
          note: "With high school graduation and 2 AP subjects at 3 or above. This is the least HKUST reads, far under the scores of the students it took. It prints no minimum by section.",
          url: HKUST,
        },
        {
          at: "CUHK",
          name: "Minimum to apply",
          least: 1190,
          note: "With a high school diploma and grade 3 in each of 2 AP tests. A Reading and Writing score of 590 meets CUHK's English requirement. This is a minimum, and CUHK prints no SAT score by program on this page.",
          url: CUHK,
        },
      ],
    },
    use: {
      headline: "What universities nearby do with your score",
      list: [
        {
          name: "The University of Hong Kong (HKU)",
          rule: "For 2027 entry, its rule for students with AP exams is at least 3 AP subjects, and then either the SAT or 2 more AP subjects. AP English Language and Composition, Research and Seminar aren't counted. It prints an expected lower boundary for each program, calls those scores competitive for entry, and says that doing better than one is not a guarantee of admission. The highest SAT score among the students it admitted in past years was 1600.",
          url: HKU,
        },
        {
          name: "The Hong Kong University of Science and Technology (HKUST)",
          rule: "One way in with an American-style diploma: high school graduation, an SAT total of 1190 or above, and 2 AP subjects each at 3 or above. It prints the middle half of its 2026 intake as 1480 to 1540.",
          now: { text: "Applications for 2027 end on June 30, 2027.", until: "2027-06-30" },
          url: HKUST,
        },
        {
          name: "The Chinese University of Hong Kong (CUHK)",
          rule: "Its minimum with an American diploma is a total of 1190 out of 1600 on the SAT and grade 3 in each of 2 AP tests. A Reading and Writing score of 590 meets its English requirement. It does not take a current Gaokao candidate through this scheme, and says they must apply through the national enrolment system.",
          url: CUHK,
        },
        {
          name: "Duke Kunshan University",
          rule: "Among the international students it admitted to the Class of 2029, the middle half of SAT scores was 1510 to 1540. You can report your own score when you apply, and an offer depends on verified scores sent by the testing agency.",
          url: DKU,
        },
        {
          name: "NYU Shanghai",
          rule: "It asks for one of five kinds of results, and the SAT is the first on its list. The others are the ACT, three AP exam scores, the IB Diploma, or an approved national exam. Its SAT code is 2562. Its deadlines are November 1 for Early Decision I, January 1 for Early Decision II and January 5 for Regular Decision, with no year on the page.",
          url: NYU_SHANGHAI,
        },
      ],
      ask: "These rules are for students with an American-style diploma and AP exams. A student who sits the Gaokao applies to the Hong Kong universities by a different route, which we did not read.",
    },
    money: [],
    school: {
      headline: "AP or the Gaokao: which route is yours",
      items: [
        [
          "If you study AP",
          "HKU, HKUST and CUHK each print a rule for an American-style diploma with AP exams and the SAT. HKU asks for at least 3 AP subjects beside the SAT. HKUST and CUHK ask for 2, at 3 or above. CUHK tells mainland students on a curriculum other than the Gaokao to use the rules of the country their qualification belongs to.",
        ],
        [
          "If you will sit the Gaokao",
          "CUHK does not take a current Gaokao candidate through its international scheme: it says they must apply through the national enrolment system. HKUST keeps a separate page for Mainland Gaokao applicants. The SAT numbers on this page are not for that route.",
        ],
        [
          "What HKU leaves out",
          "AP English Language and Composition, AP Research and AP Seminar are not counted among its AP subjects. A student who presents the ACT may be considered on comparable achievements.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT from mainland China",
      clash: {
        "2027-03-06": "About three months before the Gaokao, expected to start on June 7.",
        "2027-05-01": "About five weeks before the Gaokao, expected to start on June 7.",
        "2027-06-05":
          "Two days before the Gaokao, expected to start on June 7. HKUST's applications end on June 30.",
      },
      best: {
        text: "March 6 has the most rooms: 11 in Hong Kong and 7 centers in Macau. On December 26, 7 of Hong Kong's 11 rooms showed no seat, and 6 of Macau's 7 centers still showed seats. If you will sit the Gaokao, leave June 5 alone: it is two days before the exam is expected to start.",
        until: "2027-03-06",
      },
      centers:
        "College Board's center search listed no test center on the Chinese mainland for March 6, May 1 or June 5, 2027. We read the March list on October 3, 2026 and the other two on December 27. We found no College Board page that says why, so this page doesn't either. The seats are in Hong Kong and Macau, and the lists at the top of this page name every center for each date.",
      cities: [
        "Hong Kong: 11 rooms on March 6, 6 on May 1, 2 on June 5",
        "Macau: 7 centers on March 6, 2 on May 1, 8 on June 5",
      ],
      pay: "Every Hong Kong center on College Board's lists, and most in Macau, adds a $24 test center fee, which makes $135. City University of Macau, Macau Fong Chong School of Taipa and Pui Ching Middle School were not on the list of centers that add it when we read it. College Board says to contact the test center for the latest. The fee is charged in U.S. dollars. We found no official page on paying it by card from the mainland, so check with your bank before you register.",
      id: "College Board prints two rules and doesn't say which one covers a student who comes from the mainland. A student who travels outside their home country to test must show a valid passport. At HKEAA centers in Hong Kong, the only ID accepted is a valid government-issued photo ID, and a school ID is not. Its ID page has no rule of its own for Macau. Before you book, ask HKEAA or College Board which document they will accept from you: a passport, or an Exit-Entry Permit for Hong Kong and Macau (港澳通行证).",
    },
    questions: [
      [
        "Can I take the SAT in mainland China?",
        "College Board's center search listed no test center there for March 6, May 1 or June 5, 2027 when we read it. Its pages don't say why, and we found no rule in words, so run the search yourself before you plan. Students travel to Hong Kong or Macau, where it lists 11 rooms and 7 centers for March 6.",
      ],
      [
        "Hong Kong or Macau?",
        "Hong Kong has the most rooms on March 6, with 11, and fewer later: 6 on May 1 and 2 on June 5. All of them add $24, and most of the rooms that showed no seat were HKEAA's. Macau has 7 centers on March 6, 2 on May 1 and 8 on June 5, and all but one showed seats when we read the lists. College Board asks students testing in Hong Kong not to contact the test center.",
      ],
      [
        "Is 1500 enough for HKU?",
        "1500 is the number HKU prints for 2027 beside programs such as Medicine, Law and the BBA, each with a set of AP exams. HKU calls it an expected lower boundary, a score it considers competitive, and says that beating it is not a guarantee of admission. The highest SAT score among the students it admitted in past years was 1600.",
      ],
      [
        "I will sit the Gaokao. Are these numbers for me?",
        "No. They are for applicants with an American-style diploma and AP exams. CUHK doesn't take a current Gaokao candidate through that scheme, and HKUST keeps a separate page for the Gaokao. An SAT score still counts at universities in the United States: the lists by field at the top show the scores of the students they admitted.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "College Board asks students who test in Hong Kong not to contact the test center. It points them to the Hong Kong Examinations and Assessment Authority (HKEAA).",
      link: ["College Board's rules for testing outside the United States", POLICIES],
    },
    checked: "Checked on December 27, 2026.",
  },
  zh: CHINA_ZH,
};
