// Pakistan and Bangladesh. Sources and confidence: docs/search/pakistan-bangladesh.md.
import type { Country } from "./types";

const CHECKED = "2026-12-24";

export const PAKISTAN: Country = {
  slug: "pakistan",
  name: "Pakistan",
  zone: "Asia/Karachi",
  city: "Karachi",
  checked: CHECKED,
  en: {
    title: "SAT prep in Pakistan: LUMS, IBA, NUST | Karman Prep",
    description:
      "Check your SAT score against LUMS, IBA, NUST, Habib and AKU, see which ID is accepted in Pakistan, and take a free full-length practice test online.",
    headline: "SAT prep in Pakistan",
    lede: "Put in your score to see what LUMS, IBA, NUST, Habib and AKU do with it.",
    use: {
      text: "Every rule here is from the university's own site. They change each year, so open the link before you apply.",
      list: [
        {
          name: "LUMS",
          rule: "Asks for the SAT, the ACT or its own LCAT, with no minimum score. Law also needs the LAT.",
          now: {
            text: "For Fall 2027 the last SAT it accepts is March 6, 2027, and applications close January 27.",
            until: "2027-01-27",
          },
          url: "https://admission.lums.edu.pk/admission-faqs",
        },
        {
          name: "IBA Karachi",
          rule: "No minimum score. The highest SAT scorers are considered for direct admission or an interview, and IBA advises everyone to take its own test too.",
          url: "https://admissions.iba.edu.pk/AdmissionPolicy.php",
        },
        {
          name: "NUST",
          rule: "Takes the SAT for business, social sciences and law, with 550 in each section. Law also needs the LAT. For engineering, computing, architecture and natural sciences its page lists the ACT, not the SAT.",
          needs: 1100,
          more: true,
          url: "https://nust.edu.pk/admissions/undergraduates/applying-on-the-basis-of-scholastic-aptitude-test-sat/",
        },
        {
          name: "Habib University",
          rule: "A score of 1400 or more exempts you from part of its entrance exam. You still write the essay, and science and engineering students still take advanced math.",
          needs: 1400,
          url: "https://habib.edu.pk/admissions/international-examination-board/entrance-examination/exemptions/",
        },
        {
          name: "Aga Khan University, Arts and Sciences",
          rule: "Says it takes the SAT in place of its Accuplacer test, with 600 or more in each section. You still take AKU's own admission test.",
          now: { text: "Applications close January 12, 2027.", until: "2027-01-12" },
          needs: 1200,
          more: true,
          url: "https://www.aku.edu/faspk/study/Pages/admissions-criteria.aspx",
        },
        {
          name: "Lahore School of Economics",
          rule: "Takes 1200 with 600 in Math in place of its own exam. An interview follows.",
          needs: 1200,
          more: true,
          url: "https://lahoreschoolofeconomics.edu.pk/getProgramsAdmission/1",
        },
      ],
      ask: "Applying for medicine? The 2025 rules named the SAT II subject tests. College Board stopped giving them in 2021, and the SAT doesn't replace them. Ask PM&DC what it accepts now.",
    },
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
      id: "Bring a valid passport or your national ID card (a NIC or a juvenile card). A school ID isn't accepted in Pakistan.",
    },
    questions: [
      [
        "Is LCAT or the SAT better for LUMS?",
        "LUMS accepts either one, and law needs the LAT as well. The SAT can also be sent to universities abroad and to others in Pakistan, and you can take it more than once.",
      ],
      [
        "Can I take the SAT after O Levels?",
        "Yes. You don't have to be in a certain class. Check how long each university accepts a score: NUST and Habib ask for one from the last two years.",
      ],
      ["Can I take the SAT on a Sunday?", "No. In Pakistan the SAT is given on Saturday only."],
    ],
    help: {
      text: "EducationUSA Pakistan gives free advice in Islamabad, Lahore and Karachi to students who want to study in the United States.",
      link: ["EducationUSA Pakistan", "https://www.educationusa.pk/"],
    },
  },
};

export const BANGLADESH: Country = {
  slug: "bangladesh",
  name: "Bangladesh",
  zone: "Asia/Dhaka",
  city: "Dhaka",
  checked: CHECKED,
  en: {
    title: "SAT prep in Bangladesh: check a score | Karman Prep",
    description:
      "See which universities in Bangladesh waive their admission test for your SAT score, where the test centers are, and take a free full-length practice test.",
    headline: "SAT prep in Bangladesh",
    lede: "Put in your score to see which universities let you skip their admission test.",
    use: {
      text: "None of these ask you for the SAT. A good score can replace their admission test. Every rule is from the university's own site.",
      list: [
        {
          name: "United International University (UIU)",
          rule: "With 1000 you go straight to the interview, with no written test.",
          needs: 1000,
          url: "https://www.uiu.ac.bd/admission/admission-requirements/",
        },
        {
          name: "Independent University, Bangladesh (IUB)",
          rule: "With 1000, plus 80 in TOEFL or 5.5 in IELTS, you can ask to skip the admission test.",
          needs: 1000,
          more: true,
          url: "https://iub.ac.bd/page/ug-admission-info",
        },
        {
          name: "University of Liberal Arts Bangladesh (ULAB)",
          rule: "Its page says 1100 skips the admission test, but the page has no date and uses old SAT names. Ask ULAB before you rely on it. You may still have an interview.",
          needs: 1100,
          url: "https://admissions.ulab.edu.bd/node/2234",
        },
      ],
      ask: "Old posts say BRAC University waives its test for a SAT score. Its admissions page now says every eligible applicant takes the written test. For North South and East West, ask the admissions office for this year's score, because the numbers online disagree.",
    },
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
      centers:
        "College Board listed ten test centers in Bangladesh for the March 2027 SAT: seven in Dhaka, two in Chattogram and one in Narsingdi. None were listed in Sylhet, Rajshahi or Khulna for March, May or June 2027.",
      cities: ["Dhaka", "Chattogram", "Narsingdi"],
      id: "Your ID has to be a physical card with your photo and your name in clear English letters. A passport is the safest choice.",
    },
    questions: [
      [
        "Can I use a Bangla school ID?",
        "Don't risk it. College Board asks for an ID in clear English letters, and the test center can turn you away. Bring your passport if you have one.",
      ],
      [
        "Which deadline applies in Bangladesh?",
        "Deadlines end at 11:59 p.m. Eastern Time, which is the next morning in Dhaka. That's why some sites list a deadline one day later.",
      ],
    ],
    help: {
      text: "EducationUSA gives free advice at the American Center and EMK Center in Dhaka, and at the American Corners in Chattogram and Rajshahi.",
      link: ["EducationUSA Bangladesh", "https://bd.usembassy.gov/educationusa-bangladesh/"],
    },
  },
};
