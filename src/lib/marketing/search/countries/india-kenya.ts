// India and Kenya. Sources and confidence: docs/search/india.md and docs/search/kenya-and-shared-rules.md.
import type { Country } from "./types";

const CHECKED = "2026-12-24";

export const INDIA: Country = {
  slug: "india",
  name: "India",
  zone: "Asia/Kolkata",
  city: "Delhi",
  checked: CHECKED,
  en: {
    title: "SAT prep for Indian students: check a score | Karman Prep",
    description:
      "See which universities in India take your SAT score, which Aadhaar card is accepted, who can get 90% off the fee, and take a free full-length practice test.",
    headline: "SAT prep in India",
    lede: "Put in your score to see what universities in India and abroad do with it.",
    use: {
      text: "Every rule is from the university's own site. They change each year, so open the link before you apply.",
      list: [
        {
          name: "Krea University",
          rule: "Optional. With 1380 or more you can skip Krea's own test.",
          url: "https://krea.edu.in/sias/admissions/ba-bsc/honours/eligibility/",
          needs: 1380,
        },
        {
          name: "O.P. Jindal Global University, B.Com. and business",
          rule: "These ask for 1100. Jindal takes the SAT in place of its JSAT for many other courses too.",
          url: "https://admissions.jgu.edu.in/b-com-hons-application",
          needs: 1100,
        },
        {
          name: "Ashoka University",
          rule: "Optional and encouraged, with no cutoff score. Ashoka can make a firm offer based on it, but not to everyone.",
          url: "https://www.ashoka.edu.in/faq/",
        },
        {
          name: "FLAME University",
          rule: "The SAT can replace FLAME's own test, the FEAT. No score is published.",
          url: "https://www.flame.edu.in/admissions/ug/admission-procedure",
        },
        {
          name: "Plaksha University",
          rule: "Asks for one of these: the SAT, the ACT, JEE Main or Class 12 scores.",
          url: "https://plaksha.edu.in/programs/undergraduate/pre-registration",
        },
        {
          name: "Azim Premji University",
          rule: "Takes the SAT or CUET for undergraduate courses, except the ITEP teaching degree.",
          url: "https://azimpremjiuniversity.edu.in/undergraduate/application-process-and-timelines",
        },
        {
          name: "Bocconi University, Italy",
          rule: "At least 1040, with 520 in each section. The math and AI degree asks for 600 in Math.",
          url: "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act",
          needs: 1040,
          more: true,
        },
      ],
      ask: "College Board's chart says BITS Pilani, IIIT Hyderabad and NIFT take the SAT only from foreign nationals and NRIs. If you live in India, don't count on it there.",
    },
    school: {
      headline: "What's new if you know Class 11 and 12 math",
      items: [
        [
          "The math stops earlier",
          "The SAT has no calculus, matrices, vectors or conics. It asks simpler math in longer sentences, so the hard part is working out what the question wants.",
        ],
        [
          "The statistics are different",
          "SAT Math asks about margin of error and what a survey or an experiment can prove. You won't find those in the CBSE or JEE Main syllabus, so study them on their own.",
        ],
        [
          "Always answer",
          "JEE Main takes a mark away for a wrong answer. The SAT doesn't, so never leave a question empty. You also have a graphing calculator on screen for the whole Math section.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in India",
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
      id: "Bring your passport, your Aadhaar PVC card or the original Aadhaar letter the government sent you. A printout, a photocopy, an e-card or a photo on your phone isn't accepted, and your name must match your admission ticket.",
    },
    questions: [
      [
        "Can I get money off the SAT fee in India?",
        "Yes. College Board's India Scholars Program is for students living in India in Class XI or XII. It takes 90% off registration if your family earns less than ₹8 lakh a year, and 50% off from ₹8 to ₹15 lakh.",
      ],
      [
        "Can I take the SAT after Class 12?",
        "Yes. The SAT has no class you must be in. Check that each university still takes a score from that date.",
      ],
      [
        "Can I take the SAT on a Sunday?",
        "No. College Board doesn't offer Sunday testing in India.",
      ],
      [
        "Do I need the SAT for the United States?",
        "It depends on the university. Harvard, Yale, Stanford, Brown and Georgia Tech require a test score. Many others let you choose.",
      ],
    ],
    help: {
      text: "EducationUSA advises students in New Delhi, Mumbai, Chennai, Kolkata and Hyderabad who want to study in the United States.",
      link: ["EducationUSA India", "https://educationusa.in/about-us"],
    },
  },
};

export const KENYA: Country = {
  slug: "kenya",
  name: "Kenya",
  zone: "Africa/Nairobi",
  city: "Nairobi",
  checked: CHECKED,
  en: {
    title: "SAT prep in Kenya: check your score | Karman Prep",
    description:
      "See what your SAT score is worth from Kenya, which scholarships ask for it, where the test centers are, and take a free full-length practice test online.",
    headline: "SAT prep in Kenya",
    lede: "Put in your score to see what universities and scholarships do with it.",
    use: {
      text: "We didn't find a university in Kenya that asks students from Kenya for the SAT. Students here take it to apply abroad, often for a scholarship.",
      list: [
        {
          name: "KenSAP",
          rule: "Prepares students for the SAT and pays the exam fee. You apply before you have a score, with a KCSE of A- or better and at least a B in English.",
          now: {
            text: "This round is for the November 2026 KCSE, and applications open in mid-January 2027.",
            until: "2027-01-31",
          },
          url: "https://kensap.org/apply/",
        },
        {
          name: "Mastercard Foundation Scholars",
          rule: "Its partner universities in North America ask for the TOEFL, the SAT or both. Its partners in Africa don't.",
          url: "https://mastercardfdn.org/en/articles/becoming-a-mastercard-foundation-scholar/",
        },
        {
          name: "Harvard University, United States",
          rule: "Requires the SAT or the ACT, with no published minimum. In rare cases, if you can't get to either test, it can take your national exam results.",
          url: "https://college.harvard.edu/admissions/apply/first-year-applicants",
        },
        {
          name: "Bocconi University, Italy",
          rule: "At least 1040, with 520 in each section. The math and AI degree asks for 600 in Math.",
          url: "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act",
          needs: 1040,
          more: true,
        },
        {
          name: "King Fahd University of Petroleum and Minerals, Saudi Arabia",
          rule: "At least 1350, and you also have to pass its own math test. Reaching 1350 doesn't guarantee a place.",
          now: {
            text: "Registration runs February 1 to 11, 2027. That's before the March SAT, so you'd need a score by then.",
            until: "2027-02-11",
          },
          more: true,
          url: "https://apply.kfupm.edu.sa/undergraduate-sat-admission/",
          needs: 1350,
        },
      ],
      ask: "Some sites say Kenyan universities accept the SAT. We couldn't confirm that for students applying from Kenya, so ask the university before you pay for the test.",
    },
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
      id: "Bring your passport, your national ID card or your current school ID. It has to be a physical card that hasn't expired, with your photo and clear English text, and your name must match your admission ticket. From age 21, a school ID isn't accepted.",
    },
    questions: [
      [
        "Does College Board waive the fee for Kenyan students?",
        "No. Outside the United States, only U.S. citizens can get a College Board fee waiver. KenSAP pays the exam fee for the students it chooses.",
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
