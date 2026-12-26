// India and Kenya. Sources and confidence: docs/search/india.md and docs/search/kenya-and-shared-rules.md.
import { COLLEGE_SAT } from "@/lib/marketing/college-sat";
import type { Program } from "../programs";
import { INDIA_HI } from "./india.hi";
import type { Country } from "./types";

const CHECKED = "2026-12-24";

/** Where KenSAP says its students went (kensap.org/impact), beside each university's average SAT. */
const KENSAP: readonly Program[] = (
  [
    ["Harvard University", "Harvard", 32],
    ["Princeton University", "Princeton", 18],
    ["Massachusetts Institute of Technology", "MIT", 6],
    ["Stanford University", "Stanford", 6],
    ["University of Pennsylvania", "Penn", 20],
    ["Brown University", "Brown", 15],
    ["Yale University", "Yale", 20],
    ["Dartmouth College", "Dartmouth", 13],
  ] as const
)
  .map(([name, at, went]) => ({
    at,
    name: `${went} students from Kenya`,
    average: COLLEGE_SAT.find((c) => c.name === name)!.sat,
    source: "KenSAP",
    url: "https://kensap.org/impact/",
  }))
  .sort((a, b) => b.average - a.average);

export const INDIA: Country = {
  slug: "india",
  name: "India",
  door: "BITS, Jindal and Krea scores, and dates that miss your boards",
  zone: "Asia/Kolkata",
  city: "Delhi",
  cityIn: "दिल्ली",
  checked: CHECKED,
  en: {
    title: "SAT scores by program for Indian students | Karman Prep",
    description:
      "For students in India: SAT scores for computer science, engineering and business, scholarships that pay by score, and SAT dates that fit CBSE boards and JEE.",
    headline: "SAT prep in India",
    lede: "See the SAT scores real programs report, what a score can win you, and which test date fits around your boards.",
    home: {
      label: "In India",
      how: "These are the totals each university names on its own page. BITS prints the lowest score it took in 2026, by degree and campus.",
      programs: [
        {
          at: "BITS Pilani",
          name: "Computer Science, on a foreign passport",
          cut: 1510,
          note: "This route is only for citizens of another country. If you hold an Indian passport, you get in through BITSAT. 1510 is the Pilani campus. Goa closed at 1500 and Hyderabad at 1530. In 2026, scores were due April 15.",
          url: "https://admissions.bits-pilani.ac.in/ISA/downloads/ISA_SAT_Cut-Offs.pdf",
        },
        {
          at: "BML Munjal",
          name: "Law, for full tuition",
          least: 1451,
          note: "For the B.A. LL.B. and B.B.A. LL.B. Lower scores win part of the tuition: 1250 starts at 10%. The awards are limited and go to whoever comes first.",
          url: "https://www.bmu.edu.in/admission/scholarships/",
        },
        {
          at: "Krea",
          name: "Without its own test",
          least: 1380,
          url: "https://krea.edu.in/sias/admissions/ba-bsc/honours/eligibility/",
        },
        {
          at: "O.P. Jindal",
          name: "BBA, B.Com. and finance",
          least: 1100,
          url: "https://jgu.edu.in/view-all-requirements",
        },
        {
          at: "IIIT Hyderabad",
          name: "After Class 11 and 12 abroad",
          least: 1070,
          note: "This is the DASA route. It ranks students by their SAT total, so aim well above the minimum. You need Maths, Physics and Chemistry in Class 11 and 12. It's also open on a foreign passport. These are the 2026 rules, when scores were due May 31.",
          url: "https://ugadmissions.iiit.ac.in/dasa/",
        },
      ],
    },
    use: {
      headline: "What universities do with your score",
      list: [
        {
          name: "National University of Singapore",
          rule: "If you're in a state board, it asks for the SAT, with at least 700 in each section on one date, together with three AP exams, or for five AP exams. Each AP needs a 4, and every program except Law needs AP Calculus BC. It doesn't ask CBSE or CISCE students for that.",
          url: "https://nus.edu.sg/oam/docs/default-source/nus-publications/intlprospectus.pdf",
        },
        {
          name: "Ashoka University",
          rule: "Encourages you to send a score and has no cutoff. It can make some students a firm offer based on it.",
          url: "https://www.ashoka.edu.in/faq/",
        },
        {
          name: "Shiv Nadar University, Delhi NCR",
          rule: "Takes the SAT for engineering, natural sciences, management and humanities. No cutoff is published.",
          now: { text: "The early round closes March 31, 2027.", until: "2027-03-31" },
          url: "https://www.snuadmissions.com/",
        },
        {
          name: "FLAME University",
          rule: "The SAT can replace FLAME's own test, the FEAT.",
          url: "https://www.flame.edu.in/admissions/ug/admission-procedure",
        },
        {
          name: "Plaksha University",
          rule: "Takes the SAT as one of its four entry scores, beside the ACT, JEE Main and Class 12.",
          url: "https://plaksha.edu.in/programs/undergraduate/pre-registration",
        },
        {
          name: "University of Southampton Delhi",
          rule: "Takes an SAT score as an extra that can strengthen your application.",
          now: {
            text: "Early Round 1 for August 2027 closes January 17.",
            until: "2027-01-17",
          },
          url: "https://www.delhi.southampton.ac.uk/admissions/",
        },
      ],
    },
    money: [
      {
        name: "BML Munjal, B.A. LL.B. and B.B.A. LL.B.",
        rule: "College Board's SAT, not the university's own BMU-SAT, sets the award: 1451 or more covers all tuition, 1401 covers 75%, 1351 covers 50%, 1326 covers 25% and 1250 covers 10%. Its page is for 2025-26, so ask for this year's table.",
        url: "https://www.bmu.edu.in/admission/scholarships/",
      },
      {
        name: "Tata Scholarship at Cornell",
        rule: "Supports about 20 students from India at a time, for the whole degree, based on what your family can pay. Cornell requires the SAT or the ACT.",
        url: "https://admissions.cornell.edu/how-to-apply/first-year-applicants",
      },
      {
        name: "India Scholars, for tuition",
        rule: "With 1300 or more, and a family income under ₹8 lakh a year, you can be considered for full tuition at a partner university in India. The universities choose, so 1300 doesn't guarantee it.",
        url: "https://international.collegeboard.org/students/sat/india-scholars-program",
      },
      {
        name: "India Scholars, for the SAT fee",
        rule: "If you're in Class 11 or 12, it takes 90% off registration for a family income under ₹8 lakh a year, and 50% off from ₹8 to ₹15 lakh.",
        url: "https://international.collegeboard.org/students/sat/india-scholars-program",
      },
    ],
    school: {
      headline: "Which chapters to open first",
      items: [
        [
          "Algebra",
          "Class 10, Chapter 3: Pair of Linear Equations in Two Variables. Class 11, Chapters 5 and 9: Linear Inequalities and Straight Lines.",
        ],
        [
          "Advanced Math",
          "Class 10, Chapters 2 and 4: Polynomials and Quadratic Equations. Class 11, Chapter 2: Relations and Functions.",
        ],
        [
          "Data analysis",
          "Class 10, Chapters 13 and 14: Statistics and Probability. Class 11, Chapter 13: Statistics, for standard deviation. Conditional probability only comes in Class 12, so look at it early.",
        ],
        [
          "Geometry and trigonometry",
          "Class 10, Chapters 6 and 8 to 12. From Class 11, only radians and the unit circle in Chapter 3, and the equation of a circle in Chapter 10.",
        ],
        [
          "Not in your Maths syllabus",
          "Margin of error, what a survey or an experiment can prove, and scatterplots with a line of best fit. The SAT asks about all three, so study them on their own.",
        ],
        [
          "What you can skip",
          "Calculus, matrices, vectors, permutations, the binomial theorem, ellipses and hyperbolas aren't on the SAT.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in India",
      clash: {
        "2027-03-06":
          "CBSE Class 12 English is the day before, on March 5. Maths is three days later, on March 9. Class 10 French, and Class 12 Food Production, Health Care and Design, are on the same morning as the SAT.",
        "2027-05-01":
          "Clear. CBSE Class 12 ends April 9 and JEE Main ends April 7. JEE Advanced is on May 23.",
        "2027-06-05":
          "Two weeks after JEE Advanced. CUET may still be running: its 2027 dates aren't out, and in 2026 it had papers on June 6 and 7.",
      },
      best: {
        text: "In Class 11, take May 1 or June 5 and keep the August test, expected on August 28, for a second try. In Class 12, May 1 is the clear date, but most U.S. applications for fall 2027 close before it.",
        until: "2027-05-01",
      },
      centers:
        "College Board listed 181 test centers in about 60 cities for the March 2027 SAT. The list changes for each date.",
      cities: [
        "Mumbai",
        "Hyderabad",
        "Bengaluru",
        "Pune",
        "Chennai",
        "Kolkata",
        "Gurugram",
        "New Delhi",
        "Ahmedabad",
        "Jaipur",
        "Lucknow",
        "Kochi",
        "Chandigarh",
        "Patna",
        "Guwahati",
        "and about 45 more",
      ],
      pay: "College Board lists credit cards and PayPal. It doesn't mention debit cards or UPI, so have a credit card ready that works for international payments.",
      id: "Bring your passport, your Aadhaar PVC card or the original Aadhaar letter the government sent you. A printout, a photocopy, an e-card or a photo on your phone isn't accepted, and your name must match your admission ticket.",
    },
    questions: [
      [
        "How do U.S. universities read my marks?",
        "Each one has its own way. The University of Iowa reads 61 out of 100 in CBSE, or 50 out of 100 in CISCE, as a U.S. B. Minnesota asks you to report your marks exactly as printed and never convert them.",
      ],
      [
        "How many students from India go to the United States?",
        "39,711 undergraduates in 2025-26, out of 339,435 students from India in all, according to the Open Doors report.",
      ],
      [
        "Which universities ask for the SAT?",
        "Harvard, Yale, Stanford, Brown, Cornell and Georgia Tech are among the U.S. universities that require an SAT or ACT score.",
      ],
      [
        "Can I take the SAT after Class 12, or on a Sunday?",
        "You can take it after Class 12, because there's no class you must be in. College Board doesn't offer Sunday testing in India.",
      ],
    ],
    help: {
      text: "EducationUSA advises students in New Delhi, Mumbai, Chennai, Kolkata and Hyderabad who want to study in the United States.",
      link: ["EducationUSA India", "https://educationusa.in/about-us"],
    },
  },
  hi: INDIA_HI,
};

export const KENYA: Country = {
  slug: "kenya",
  name: "Kenya",
  door: "KenSAP's universities, and the dates in your school holidays",
  zone: "Africa/Nairobi",
  city: "Nairobi",
  checked: CHECKED,
  en: {
    title: "SAT prep in Kenya: scores and scholarships | Karman Prep",
    description:
      "Average SAT scores at the universities KenSAP students from Kenya went to, scholarships that pay by score, and the test dates in your school holidays.",
    headline: "SAT prep in Kenya",
    lede: "See the average SAT at the universities Kenyan students win places at, and which test date falls in your holidays.",
    home: {
      label: "Where KenSAP students went",
      how: "KenSAP says it has placed 338 students from Kenya since 2004, all with full financial aid. Each score is the average SAT of the students that university admitted, from College Scorecard.",
      programs: KENSAP,
    },
    money: [
      {
        name: "KenSAP",
        rule: "Takes 15 to 20 students a year, prepares them for the SAT and pays the exam fee. You need a KCSE of A- or better, with at least a B in English. With an A-, you also write a statement saying why it should consider you. Once you get the form, you have 72 hours to send it back.",
        now: {
          text: "This round is for the November 2026 KCSE, and applications open in mid-January 2027.",
          until: "2027-01-31",
        },
        url: "https://kensap.org/apply/",
      },
      {
        name: "SAT fee waivers through HALI",
        rule: "College Board doesn't give fee waivers to Kenyan students directly. At least one group in the HALI network says it gets SAT waivers through it. Its Kenyan members include Equity Group Foundation, Zawadi Africa and KenSAP, so if you're in one of their programs, ask.",
        url: "https://haliaccess.org",
      },
      {
        name: "Mastercard Foundation Scholars",
        rule: "Its partner universities in North America ask for the SAT, the TOEFL or both.",
        url: "https://mastercardfdn.org/en/articles/becoming-a-mastercard-foundation-scholar/",
      },
    ],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're doing KCSE",
          "You already know most of the math. What's new is the way it's asked: short questions with a calculator on screen, and marks only for the answer, never for your working.",
        ],
        [
          "If you're doing IGCSE or A Levels",
          "The math will feel familiar. Give your time to grammar and punctuation, which follow fixed rules you can learn.",
        ],
        [
          "If you're in senior school under CBE",
          "You'll finish with the KCBE, which universities abroad haven't seen before. Ask each one how it will read your results.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Kenya",
      clash: {
        "2027-03-06": "During Term 1, the week after half-term.",
        "2027-05-01": "The last weekend of the April holiday. Term 2 opens on May 3.",
        "2027-06-05": "During Term 2, a few days before half-term.",
      },
      best: {
        text: "If you board, May 1 is the date you can take without leaving school. College Board also expects a test on August 28, the last weekend of the August holiday. KCSE is expected from November 8 to 26, so finish the SAT before then.",
        until: "2027-05-01",
      },
      centers:
        "College Board listed 12 test centers in Kenya for March 2027, 11 for May and 9 for June. Most are around Nairobi. None were listed in Kisumu.",
      cities: [
        "Nairobi",
        "Mombasa",
        "Eldoret",
        "Malindi",
        "Kijabe (March and May)",
        "Molo (March)",
      ],
      pay: "College Board takes Visa. An M-PESA GlobalPay virtual Visa adds 3.5%, about $4 on this fee, and Safaricom doesn't give that back if the payment is reversed. It also says some sellers refuse prepaid cards, so have a bank card ready too.",
      id: "Bring your passport, your national ID card or your current school ID. It has to be a physical card that hasn't expired, with your photo and clear English text, and your name must match your admission ticket. From age 21, a school ID isn't accepted.",
    },
    questions: [
      [
        "How do U.S. universities read my KCSE?",
        "Each one has its own way. Andrews University reads an A or A- as 4.0, a B as 3.33 and a C+ as 3.0. James Madison and Portland State look for an average of 8 out of 12.",
      ],
      [
        "How many students from Kenya go to the United States?",
        "5,560 in 2025-26, and 2,509 of them were undergraduates, according to the Open Doors report. More were in Washington State than in any other.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "EducationUSA is the U.S. government's network of advising centers for students who want to study in the United States.",
      link: ["Find an EducationUSA center", "https://educationusa.state.gov/find-advising-center"],
    },
  },
};
