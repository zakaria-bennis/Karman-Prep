// Italy. Sources and confidence: docs/search/italy.md and docs/search/italy-local.md. Every number here was read
// a second time on the university's own page on December 27, 2026. A minimum is a floor: none of these is the
// score that gets a student in, and the page says so wherever one appears. Politecnico di Torino and Cattolica
// set their minimum by section, so the total beside them is the lowest that can meet it, and the name says so.
import { ITALY_IT } from "./italy.it";
import type { Country } from "./types";

const BOCCONI_SAT =
  "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act";
const BOCCONI_ROUNDS =
  "https://www.unibocconi.it/en/programs/bachelor-science/application-and-admission/timeline-and-selection";
const BOLOGNA_CLABE =
  "https://corsi.unibo.it/s/3394/p/en/enrolling-clabe/bando-clabe-clame-2025-2026-con-stampigliatura.pdf/@@download/file/Bando%20CLABE-CLAME%202026-2027con%20stampigliatura.pdf";
const BOLOGNA_CLEF =
  "https://corsi.unibo.it/s/3440/p/en/programme-enrollment-new-2/abstract-bando-etac-2025.pdf/@@download/file/Abstract%20bando%20ETAC_CLEF_2026%20EN.pdf";
const POLIMI =
  "https://www.polimi.it/en/prospective-students/how-to-apply/admission-to-laurea-programmes/engineering/you-have-an-alternative-test/sat";
const POLITO =
  "https://www.polito.it/en/education/applying-studying-graduating/admissions-and-enrolment/bachelor-s-degree-programmes/admission-test";
const LUISS =
  "https://www.luiss.it/en/orientation-and-admissions/admission-procedures/admission-for-bachelor%27s-degrees-and-the-single-cycle-law-degree/non-eu-schengen-students/admission-for-non-eu-schengen-students-certification";
const LUISS_AWARDS =
  "https://www.luiss.it/sites/default/files/2026-01/Bando%20SAT%20ACT%20IB%20ENG%2026%2027%2023%20gen%2026_signed.pdf";
const CATTOLICA =
  "https://international.unicatt.it/ucscinternational-admission-and-tuition-entry-requirements";

export const ITALY: Country = {
  slug: "italy",
  name: "Italy",
  door: "Bocconi, Bologna and Luiss by SAT, and the test date each deadline needs",
  zone: "Europe/Rome",
  city: "Rome",
  cityIn: "Roma",
  checked: "2026-12-27",
  en: {
    title: "SAT scores for Bocconi, Bologna and Luiss | Karman Prep",
    description:
      "For students in Italy: the SAT minimums at Bocconi, Luiss, Cattolica and the Politecnico di Torino, how Bologna ranks by SAT, and the test date each deadline needs.",
    headline: "SAT prep in Italy",
    lede: "In Italy the SAT is an entrance test for Italian universities too. See the minimum each one prints, what it does with your score, and which test date its deadline needs.",
    home: {
      label: "In Italy",
      how: "Each number is a minimum the university prints on its own page: a lower score isn't read. It is a floor, not the score that gets you in. We found no page where one of these universities prints the scores of the students it admitted.",
      programs: [
        {
          at: "Politecnico di Torino",
          name: "Engineering: 700 in each section",
          least: 1400,
          note: "The rule is 700 in Reading and Writing and 700 in Math, in place of the TOLC-I or the CEnT-S. So 1400 is the lowest total that can meet it, and a 1400 made of 750 and 650 does not. The Politecnico says an SAT score doesn't guarantee admission. This is for 2027/2028, for Engineering and the professional Bachelor's degrees.",
          url: POLITO,
        },
        {
          at: "Luiss",
          name: "On a passport from outside the EU and Schengen",
          least: 1200,
          note: "This route is only for citizens of a country outside the European Union and the Schengen area. The score has to be less than 3 years old, and Luiss has to receive it from College Board itself. This is for 2027/2028.",
          url: LUISS,
        },
        {
          at: "Cattolica",
          name: "Economics and Management: 560 in each section",
          least: 1120,
          note: "The rule is 560 in each section, so 1120 is the lowest total that can meet it. Both sections have to come from one test date: Cattolica doesn't combine dates. This is for its Bachelor's degree in Economics and Management.",
          url: CATTOLICA,
        },
        {
          at: "Bocconi",
          name: "Every Bachelor and Law program",
          least: 1040,
          note: "Bocconi doesn't consider a total under 1040, or a section under 520. That makes 1040 a floor, not a target: above it, your score is compared with every other applicant's, and the test counts for 55% of the decision. The math and AI degree asks for 600 in Math. Only your best single test date counts.",
          url: BOCCONI_SAT,
        },
      ],
    },
    use: {
      headline: "What universities do with your score",
      list: [
        {
          name: "Bocconi: the SAT in place of its own test",
          rule: "Takes the SAT or the ACT in place of the Bocconi online test and treats them as equal, using its own tables of percentiles. Its SAT page gives a minimum, and no average and no cutoff.",
          url: BOCCONI_SAT,
        },
        {
          name: "Bocconi: how it decides",
          rule: "For entry in 2027-28, the test counts for 55% and your grades from the third-last and second-last years of school for 45%. Letters and a CV aren't considered.",
          now: {
            text: "The winter session ends on January 26, 2027, at 3:00 p.m. Italian time, before the March SAT. Bocconi only has to be named as a score recipient by then.",
            until: "2027-01-26",
          },
          url: BOCCONI_ROUNDS,
        },
        {
          name: "University of Bologna: Business and Economics (CLABE, CLAME)",
          rule: "These two degrees taught in English take the SAT as their entrance test and rank applicants by their SAT total divided by 10. No minimum is set, and Math under 500 out of 800 adds extra coursework (OFA). For 2026/27, CLABE had 177 places and CLAME 75. The first selection took applications from February 10 to May 4 and the second from May 5 to July 3. The call for 2027/28 wasn't out when we checked.",
          url: BOLOGNA_CLABE,
        },
        {
          name: "University of Bologna: Economics and Finance (CLEF), Tourism (ETAC)",
          rule: "The same rule: the SAT total divided by 10, with your highest total counted and ties going to the younger applicant. Math under 500 out of 800 at CLEF, or under 400 at ETAC, adds extra coursework (OFA). For 2026/27, CLEF had 130 places and ETAC 120. The call for 2027/28 wasn't out when we checked.",
          url: BOLOGNA_CLEF,
        },
        {
          name: "Politecnico di Milano: Engineering",
          rule: "Takes the SAT in place of its own test, the TOL, and converts it to the TOL's scale of 100 with a tool on its site. On that scale, under 30 you can't enrol and from 30 you enter the ranking lists. Those are TOL points, not SAT points. You can take the SAT as often as you like, and the best converted score counts.",
          now: {
            text: "In your final year, for entry in 2027/2028, the test has to be taken and the score recorded before noon on June 3, 2027.",
            until: "2027-06-03",
          },
          url: POLIMI,
        },
        {
          name: "Luiss: citizens of countries outside the EU and Schengen",
          rule: "Asks for 1200 out of 1600, an ACT of 25 or an IB of 36. Tuition for 2027/2028 is €15,000 a year, and results come by the end of April.",
          now: {
            text: "Luiss has to have both your application and your score from College Board by February 10, 2027, so the March SAT is too late.",
            until: "2027-02-10",
          },
          url: LUISS,
        },
        {
          name: "Cattolica: Economics and Management",
          rule: "Asks for an SAT or ACT score if you have an American or Canadian diploma, or had no mathematics in your last two years of school, unless you sit Cattolica's own admission test. If you sit that test, it won't read your SAT score afterwards.",
          url: CATTOLICA,
        },
      ],
      ask: "The rules for 2027/28 were still coming out when we checked. Read the university's own call before you register for a test.",
    },
    money: [
      {
        name: "Luiss scholarships by SAT ranking",
        rule: "For citizens of Italy, the EU or a Schengen country admitted on an SAT, ACT or IB result. The call for 2026/27 gave 16 awards in order of SAT or ACT score and 2 by IB, with no minimum score. Each one takes 50% off the second and third instalments of the year's tuition. Applications for that call were taken from January 27 to March 25. The call for 2027/28 wasn't out when we checked.",
        url: LUISS_AWARDS,
      },
    ],
    school: {
      headline: "Sending your score: codes and rules",
      items: [
        [
          "Bocconi",
          "Code 7206. Scores from before 2022 aren't counted. If you sat the SAT more than once, it takes your highest total from one date, never sections from different dates.",
        ],
        [
          "University of Bologna",
          "Code 6993. For 2026/27 it counted tests taken from February 1, 2024, and the official score had to reach Bologna by the last day of each selection.",
        ],
        [
          "Politecnico di Milano",
          "Code 7364. Give it when you register for the SAT, or send your score report to that code afterwards.",
        ],
        [
          "Luiss",
          "The score has to come to Luiss from College Board itself, from a test taken in the past 3 years.",
        ],
        [
          "Cattolica",
          "Upload the full scores of every date you sat. At least one complete sitting has to meet the minimum in both sections.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Italy",
      clash: {
        "2027-03-06":
          "Clear of school exams. It comes after Bocconi's winter session and after Luiss's deadline for citizens of countries outside the EU.",
        "2027-05-01":
          "Clear of school exams. Like March, it falls inside the Politecnico di Milano's window for final-year students, which ends on June 3.",
        "2027-06-05":
          "Eleven days before the first written paper of the Maturità, expected on June 16. It comes after the Politecnico di Milano's June 3 deadline for final-year students.",
      },
      best: {
        text: "In your fourth year, take May 1 or June 5 and keep the August test, expected on August 28, for a second try: Bocconi's early session was in September in 2026. In your fifth year, March 6 and May 1 are the dates that still serve the Politecnico di Milano, and Bologna's selections if it keeps the 2026 calendar.",
        until: "2027-05-01",
      },
      centers:
        "College Board listed 21 test centers in Italy for March 2027 and 22 for June. Its May list was shorter when we read it on November 29: 14 centers, and none in Bologna, Verona or Turin itself. On December 27, none of Milan's 5 March centers showed a free seat, so register early there. South of Rome, the March list had 1 center in Naples and 1 in Salerno, and no list had one in Sicily or Sardinia.",
      cities: [
        "Milan",
        "Rome",
        "Florence",
        "Turin and Chieri",
        "Bologna (March and June)",
        "Padua",
        "Verona (March and June)",
        "Trieste (March and June)",
        "Viterbo",
        "Naples (March)",
        "Salerno (March and June)",
        "Genoa (May)",
      ],
      pay: "The fee is set in U.S. dollars, so your bank decides what it comes to in euros. No center in Italy is on College Board's list of centers that add $24.",
      id: "Bring a photo ID that hasn't expired: your identity card, your passport, or the card of the school you attend now. It has to be the original, not a copy or a picture on your phone, and your name must match your admission ticket exactly. If you travel to another country to test, bring your passport.",
    },
    questions: [
      [
        "Is 1040 enough for Bocconi?",
        "It is enough to be considered, and no more than that. Bocconi doesn't consider a total under 1040 or a section under 520. Above that, it sets you against every other applicant: the test is 55% of the decision and your school grades 45%. Its pages give no average, so aim well above the floor.",
      ],
      [
        "Can I use one score in Italy and in the United States?",
        "Yes. It is the same test and the same score. You send it to each university under that university's College Board code, and each one reads it by its own rule: a minimum at Bocconi and Luiss, a ranking at Bologna, a converted score at the Politecnico di Milano.",
      ],
      [
        "Which SAT score does the Politecnico di Milano ask for?",
        "It gives none in SAT points. It turns your SAT into a score out of 100, the scale of its own test, and its thresholds of 30 and 75 are on that scale. The conversion is done by a tool on its site, which we couldn't read, so we print no SAT number for them.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "EducationUSA advises students who want to study in the United States. In Italy its center is at the U.S.-Italy Fulbright Commission in Rome, with a second one at the U.S. Consulate in Naples.",
      link: ["EducationUSA in Rome", "https://educationusa.state.gov/node/522"],
    },
    checked: "Checked on December 27, 2026.",
  },
  it: ITALY_IT,
};
