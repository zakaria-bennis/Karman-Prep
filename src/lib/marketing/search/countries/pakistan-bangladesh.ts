// Pakistan and Bangladesh. Sources and confidence: docs/search/pakistan-bangladesh.md.
import { BANGLADESH_BN } from "./bangladesh.bn";
import { PAKISTAN_UR } from "./pakistan.ur";
import type { Country } from "./types";

const CHECKED = "2026-12-24";
/** IBA's list of results. Each round's file prints its cutoffs, but it names students too, so only the list
 *  is linked. */
const IBA = "https://admissions.iba.edu.pk/results.php";

export const PAKISTAN: Country = {
  slug: "pakistan",
  name: "Pakistan",
  door: "IBA's cutoffs by program, and the average at LUMS",
  zone: "Asia/Karachi",
  city: "Karachi",
  cityIn: "کراچی",
  checked: CHECKED,
  en: {
    title: "SAT scores for IBA, LUMS and NUST programs | Karman Prep",
    description:
      "For students in Pakistan: IBA's SAT cutoffs by program, the average at LUMS, scholarships that pay by score, and SAT dates that fit FSc and Cambridge exams.",
    headline: "SAT prep in Pakistan",
    lede: "See the SAT cutoffs IBA prints for each program, the average at LUMS, and what your score can win you abroad.",
    home: {
      label: "In Pakistan",
      how: "A cutoff is the lowest total IBA Karachi took for direct admission in its first round for Fall 2026. The average is LUMS's Class of 2030. The others are the lowest score each university names.",
      programs: [
        {
          at: "IBA Karachi",
          name: "BBA",
          cut: 1460,
          note: "You also needed 600 in each section. An interview was possible from 1400. Round 2 closed at 1440.",
          url: IBA,
        },
        {
          at: "IBA Karachi",
          name: "Economics and Data Science",
          cut: 1460,
          note: "You also needed 640 in Math and 600 in Reading and Writing. Round 2 closed higher, at 1480.",
          url: IBA,
        },
        {
          at: "IBA Karachi",
          name: "Economics",
          cut: 1440,
          note: "You also needed 600 in each section. Round 2 closed at 1400.",
          url: IBA,
        },
        {
          at: "IBA Karachi",
          name: "Social Sciences",
          cut: 1410,
          note: "You also needed 600 in each section. Round 2 closed at 1360.",
          url: IBA,
        },
        {
          at: "IBA Karachi",
          name: "Computer Science",
          cut: 1400,
          note: "You also needed 670 in Math and 600 in Reading and Writing. Round 2 closed at 1420, and in 2025 the first round closed at 1470.",
          url: IBA,
        },
        {
          at: "LUMS",
          name: "Every major",
          average: 1400,
          note: "LUMS has no minimum score. It reads the SAT beside your grades.",
          url: "https://admission.lums.edu.pk/undergraduate-programmes",
        },
        {
          at: "Habib",
          name: "Without part of its entrance exam",
          least: 1400,
          note: "Habib also describes this as 700 or more in each section, so check with it. You still write the essay, and science and engineering students still take advanced math. Its last deadline each year can fall before the March SAT, so plan to have the score by December.",
          url: "https://habib.edu.pk/admissions/international-examination-board/entrance-examination/exemptions/",
        },
        {
          at: "Aga Khan (AKU)",
          name: "Arts and Sciences",
          least: 1200,
          note: "That's 600 in each section, in place of its Accuplacer test. You still take AKU's own admission test. It closes applications in January, so plan to have the score by December.",
          url: "https://www.aku.edu/faspk/study/Pages/admissions-criteria.aspx",
        },
        {
          at: "Lahore School of Economics",
          name: "In place of its exam",
          least: 1200,
          note: "You also need 600 in Math, and an interview follows.",
          url: "https://lahoreschoolofeconomics.edu.pk/getProgramsAdmission/1",
        },
        {
          at: "NUST",
          name: "Business, social sciences and law",
          least: 1100,
          note: "That's 550 in each section. Law also needs the LAT. For engineering, computing, architecture and natural sciences, NUST lists the ACT.",
          url: "https://nust.edu.pk/admissions/undergraduates/applying-on-the-basis-of-scholastic-aptitude-test-sat/",
        },
      ],
    },
    use: {
      headline: "How each one counts your score",
      list: [
        {
          name: "IBA Karachi",
          rule: "If you take both the SAT and IBA's own test, it places you on the higher of the two. Each round has its own cutoffs, printed with its results.",
          now: { text: "Round 3 forms are due June 9, 2027.", until: "2027-06-09" },
          url: "https://cs.iba.edu.pk/bscs/eligibility-criteria.php",
        },
        {
          name: "LUMS",
          rule: "The SAT, the ACT or LUMS's own LCAT, with the LAT as well for law. The LCAT and IBA's Round 2 test are on the same day, so an SAT score lets you apply to both.",
          now: {
            text: "Both tests are on March 21, 2027. For Fall 2027 LUMS takes the SAT up to March 6, and applications close January 27.",
            until: "2027-01-27",
          },
          url: "https://admission.lums.edu.pk/admission-faqs",
        },
        {
          name: "FAST-NUCES",
          rule: "Takes the SAT from students who live abroad, as half of the merit score in computing and business and a third in engineering. If you live in Pakistan, plan on FAST's own test or the NTS NAT.",
          url: "https://www.nu.edu.pk/Admissions/ProspectusUpload/Admission%20Information.pdf",
        },
      ],
      ask: "Applying for medicine? The 2025 rules named the SAT II subject tests, which College Board stopped giving in 2021. Ask PM&DC what it accepts now.",
    },
    money: [
      {
        name: "LUMS National Outreach Programme",
        rule: "Full tuition, and up to 40% more for hostel, food and books, for students with at least 80% in Matric and financial need. In your first year of FSc or A Levels, apply for its Summer Coaching Session. In your last year, you can still be considered if you ask for financial aid when you apply to LUMS.",
        now: {
          text: "The first-year deadline is February 23, 2027, to start in fall 2028.",
          until: "2027-02-23",
        },
        url: "https://nop.lums.edu.pk/faqs-nop",
      },
      {
        name: "EducationUSA Opportunity Funds",
        rule: "For students with financial need, run in Pakistan by USEFP. It has paid for testing, application fees and flights. Ask if it's taking applications this year.",
        url: "https://newsletter.usefp.org/2023/07/opportunity-fund-students-head-to-top-schools-across-the-united-states/",
      },
      {
        name: "Competitive College Club",
        rule: "A free year of help from USEFP with applying to U.S. universities. Your school counselor has to nominate you before your final year, so ask early.",
        url: "http://newsletter.usefp.org/2024/07/ccc-students-receive-acceptances-from-top-u-s-universities/",
      },
    ],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're doing O Levels",
          "You already know most of SAT Math. Practice linear and quadratic equations until they're fast, then learn the statistics questions, which ask you to read tables and graphs.",
        ],
        [
          "If you're doing A Levels",
          "The math is easier than yours, so the mistakes come from the wording and the clock. Give more of your time to Reading and Writing.",
        ],
        [
          "If you're doing FSc or Matric",
          "The SAT has no calculus, and a reference sheet with many of the geometry formulas is on screen. What's new is that each question has to be understood, since very few repeat a pattern word for word.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Pakistan",
      clash: {
        "2027-03-06":
          "The last SAT LUMS takes for Fall 2027. It's ten days before Matric starts in Punjab, on March 16, and Eid is expected around March 10.",
        "2027-05-01":
          "Between O Level Pakistan Studies Paper 1 (April 30) and Paper 2 (May 3). Cambridge exams run April 26 to June 11. Scores come out in time for IBA's Round 3.",
        "2027-06-05":
          "During Cambridge exams. Scores come out after IBA's Round 3 form is due, on June 9.",
      },
      best: {
        text: "In your last year of FSc or A Levels, build around March 6. It's before the board and Cambridge exams, and LUMS can still use the score. At IBA it's in time for Round 3, but not for Round 2, whose forms close on March 8, before scores come out.",
        until: "2027-03-06",
      },
      centers:
        "College Board listed 24 test centers in Pakistan for the March 2027 SAT, ten of them in Lahore. Faisalabad has a center in May and June, but not in March.",
      cities: [
        "Lahore",
        "Islamabad",
        "Karachi",
        "Multan",
        "Rawalpindi",
        "Abbottabad",
        "Hasan Abdal",
        "Mirpurkhas",
        "Faisalabad (May and June)",
      ],
      pay: "College Board takes Visa, Mastercard and UnionPay cards. Pakistan adds a tax when you pay abroad by card: 0.5% if the cardholder files taxes and 1% if not. On this fee that's about a dollar at most, and your bank may add its own charge.",
      id: "Bring a valid passport or your national ID card (a NIC or a juvenile card). A school ID isn't accepted in Pakistan.",
    },
    questions: [
      [
        "How do U.S. universities read my FSc marks?",
        "Each one has its own way. Texas State University counts marks of 60% to 100% as a U.S. A, and 50% to 59% as a B.",
      ],
      [
        "Do my A Levels earn college credit?",
        "At some universities. The University of Southern California gives 8 units for each A Level at B or better, and none for O Levels or AS Levels.",
      ],
      [
        "How many students from Pakistan go to the United States?",
        "14,340 in 2025-26, up 8.9% in a year, and 5,021 of them were undergraduates, according to the Open Doors report.",
      ],
      [
        "Can I take the SAT after O Levels, or on a Sunday?",
        "You can take it after O Levels, because there's no class you must be in. NUST and Habib ask for a score from the last two years. In Pakistan the SAT is given on Saturday only.",
      ],
    ],
    help: {
      text: "EducationUSA Pakistan gives free advice in Islamabad, Lahore and Karachi to students who want to study in the United States.",
      link: ["EducationUSA Pakistan", "https://www.educationusa.pk/"],
    },
  },
  ur: PAKISTAN_UR,
};

export const BANGLADESH: Country = {
  slug: "bangladesh",
  name: "Bangladesh",
  door: "Which test 1000 lets you skip, and dates that miss HSC",
  zone: "Asia/Dhaka",
  city: "Dhaka",
  cityIn: "ঢাকার",
  checked: CHECKED,
  en: {
    title: "SAT scores by program, for Bangladesh | Karman Prep",
    description:
      "SAT scores for engineering, computing and business, universities in Bangladesh that skip their test for 1000, and the SAT dates that miss HSC and Eid.",
    headline: "SAT prep in Bangladesh",
    lede: "See the SAT scores real programs report, which test you can skip at home, and which date misses HSC and Eid.",
    home: {
      label: "In Bangladesh",
      how: "These are the totals each university names for skipping its admission test.",
      programs: [
        {
          at: "United International (UIU)",
          name: "Straight to the interview",
          least: 1000,
          url: "https://www.uiu.ac.bd/admission/admission-requirements/",
        },
        {
          at: "Independent (IUB)",
          name: "Without the admission test",
          least: 1000,
          note: "You also need 80 in TOEFL or 5.5 in IELTS, and you have to ask for it.",
          url: "https://iub.ac.bd/page/ug-admission-info",
        },
      ],
    },
    money: [
      {
        name: "Universities that meet full need",
        rule: "Princeton, Yale, Brown, Amherst, Bowdoin and Dartmouth say they meet the full financial need of the students they admit from any country. Ask for aid at the same time as admission. Their SAT ranges are under Full financial aid, at the top of this page.",
        url: "https://admission.princeton.edu/cost-aid",
      },
      {
        name: "Mississippi's award for science majors",
        rule: "Another $2,000 a year for four years, for a 1300 with a 3.5 average on the U.S. scale in a science, computing or engineering major. You can't add it to an award above $20,000.",
        url: "https://olemiss.edu/global/international-students-oge/scholarships-international-students/",
      },
    ],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're doing HSC or SSC in Bangla",
          "Your math is strong enough, but the questions are in English. Do SAT Math in English from the first day, so the words stop slowing you down.",
        ],
        [
          "If you're doing O or A Levels",
          "You already know most of SAT Math. Practice for speed, then give your time to grammar and punctuation, which follow fixed rules you can learn.",
        ],
        [
          "If you're studying for university admission tests",
          "On the SAT, a reference sheet and a calculator are on screen, and very few questions repeat a pattern word for word.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Bangladesh",
      clash: {
        "2027-03-06":
          "Two days before the Eid holiday, set for March 8 to 12, and about a week before SSC, expected in mid-March.",
        "2027-05-01":
          "Five weeks before HSC, if its June 6 start holds. The first Edexcel A Level papers are on May 4, and Cambridge exams have already started.",
        "2027-06-05":
          "HSC is provisionally set to start the next day, June 6. Check your board's final routine before you register.",
      },
      best: {
        text: "If you're taking HSC in 2027, May 1 leaves you the most room between Eid and your exams. For Cambridge or Edexcel A Levels, March 6 is safer, because it comes before every paper.",
        until: "2027-03-06",
      },
      centers:
        "College Board listed ten test centers in Bangladesh for the March 2027 SAT: seven in Dhaka, two in Chattogram and one in Narsingdi. None were listed in Sylhet, Rajshahi or Khulna for March, May or June 2027.",
      cities: ["Dhaka", "Chattogram", "Narsingdi"],
      pay: "Bangladesh Bank's rules name the SAT as an exam fee you can pay abroad by international card. If you don't have one, they also let banks give you a Virtual Card for it, so ask your bank.",
      id: "Your ID has to be a physical card with your photo and your name in clear English letters. A passport is the safest choice.",
    },
    questions: [
      [
        "Do I need my HSC result before I apply abroad?",
        "Not everywhere. Texas State University, for one, doesn't need it to complete your application. You send it when it's out. It counts 60% and above as a U.S. A.",
      ],
      [
        "How many students from Bangladesh go to the United States?",
        "22,534 in 2025-26, more than from all but seven other countries, according to the Open Doors report. Undergraduates grew 18% in one year, to 4,773.",
      ],
      [
        "Can I use a Bangla school ID?",
        "Don't risk it. College Board asks for an ID in clear English letters, and the test center can turn you away. Bring your passport if you have one.",
      ],
    ],
    help: {
      text: "EducationUSA advises students at the American Center and EMK Center in Dhaka, and at the American Corners in Chattogram and Rajshahi. Many of its sessions are free. Some services may have a fee, so ask first.",
      link: ["EducationUSA Bangladesh", "https://bd.usembassy.gov/educationusa-bangladesh/"],
    },
  },
  bn: BANGLADESH_BN,
};
