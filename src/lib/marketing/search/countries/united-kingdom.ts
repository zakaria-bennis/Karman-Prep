// The United Kingdom. Sources and confidence: docs/search/united-kingdom.md and united-kingdom-local.md. Every
// number here was read a second time on the university's, the exam body's or College Board's own page on
// December 27, 2026.
//
// Who the page is for. Two kinds of student sit the SAT here, and the page says so in its first lines. The pupil
// at a British school who is aiming at the United States gets what College Board never sets side by side: the
// SAT's days against GCSEs, A levels and the Scottish exams, and every test center by date (`plan`). The student
// with a U.S. diploma who is applying to a UK university gets the one table of what each prints: a score that
// counts only together with AP exams, and the page says which, beside every number. A British university makes
// an A level, Higher or IB student its offer on those grades, and the page says that plainly too.
//
// The spelling is the site's own, American, as on Kenya's page: the words around every page (Test centers,
// program) are shared and the SAT itself is written that way. What a British student calls by name keeps its
// name: A levels, GCSEs, Highers, Year 12, S5, results day, the Sutton Trust US Programme.
import type { Center, Country } from "./types";

const CAMBRIDGE =
  "https://www.undergraduate.study.cam.ac.uk/international-students/international-entry-requirements";
const UCL = "https://www.ucl.ac.uk/prospective-students/international/united-states-america";
const LSE = "https://www.lse.ac.uk/study-at-lse/international-students/united-states-of-america";
const IMPERIAL =
  "https://www.imperial.ac.uk/study/apply/undergraduate/entry-requirements/accepted-qualifications/";
const EXETER = "https://www.exeter.ac.uk/international-students/usa/";
const ST_ANDREWS = "https://www.st-andrews.ac.uk/subjects/entry/usa/";
const EDINBURGH =
  "https://www.ed.ac.uk/studying/international/country/americas/united-states-of-america";
const SUTTON = "https://www.suttontrust.com/our-programmes/us-programme/";

const MARCH = "2027-03-06";
const MAY = "2027-05-01";
const JUNE = "2027-06-05";
const ALL = [MARCH, MAY, JUNE] as const;
const at = (name: string, ...days: readonly string[]): Center => ({ name, days });

export const UNITED_KINGDOM: Country = {
  slug: "united-kingdom",
  name: "United Kingdom",
  door: "Cambridge, UCL and Edinburgh by SAT, and the test date that misses your exams",
  zone: "Europe/London",
  city: "London",
  checked: "2026-12-27",
  en: {
    title: "SAT in the UK: dates, test centers and scores | Karman Prep",
    description:
      "For students in the United Kingdom: the SAT date that misses GCSEs, A levels and Highers, every test center by date, and the scores Cambridge, UCL and Edinburgh print.",
    headline: "SAT prep in the United Kingdom",
    lede: "Two kinds of student sit the SAT in the UK. At a British school and aiming at the United States? Start with the test date that misses your exams. Applying to a UK university on a U.S. diploma? Start with the score each one prints.",
    home: {
      label: "UK universities, with AP exams",
      how: "These numbers are for applicants with U.S. qualifications: a U.S. high school diploma and AP exams. Each is a minimum the university prints on its own page, and it counts only together with the AP scores named when you tap it. None of these universities prints the scores of the students it admitted. If you're taking A levels, Highers or the IB, a UK university makes your offer on those grades, and your SAT score is for the U.S. programs in the other lists.",
      programs: [
        {
          at: "Cambridge",
          name: "Sciences and Economics: 750 in Math",
          least: 1500,
          note: "For Chemical Engineering, Computer Science, Engineering, Mathematics, Medicine, Natural Sciences, Psychological and Behavioural Sciences, Veterinary Medicine and Economics, with at least 750 in Math. It counts beside AP exams: Cambridge typically looks for at least five AP scores of 5 in subjects related to the course, and a high grade average in the diploma. This is for 2027 entry.",
          url: CAMBRIDGE,
        },
        {
          at: "UCL",
          name: "Courses that ask A*A*A at A level",
          least: 1500,
          note: "With two AP exams at grade 5 and your high school diploma. UCL's other route is five AP exams at 5 and no SAT. Its steps below this one are 1470 for A*AA and 1440 for AAA. This is for 2027 entry.",
          url: UCL,
        },
        {
          at: "Cambridge",
          name: "All other courses: 730 in Reading and Writing",
          least: 1460,
          note: "With at least 730 in Reading and Writing. It counts beside AP exams: Cambridge typically looks for at least five AP scores of 5 in subjects related to the course, and a high grade average in the diploma. This is for 2027 entry.",
          url: CAMBRIDGE,
        },
        {
          at: "Imperial",
          name: "With three AP exams",
          least: 1460,
          note: "With at least three AP exams at grades 5, 5 and 4 and a school-leaving qualification such as the U.S. high school diploma. Imperial's other route is five AP exams at 5, 5, 5, 4 and 4, with no SAT. Its page names no entry year.",
          url: IMPERIAL,
        },
        {
          at: "LSE",
          name: "Courses that ask A*AA or AAA",
          least: 1450,
          note: "With a diploma grade average of at least 3.7, and AP Calculus BC at grade 5 for a degree that asks for mathematics. For a course that asks AAB the SAT minimum is 1400. LSE's other route is five AP exams. Its page names no entry year.",
          url: LSE,
        },
        {
          at: "Exeter",
          name: "Courses that ask A*AA",
          least: 1430,
          note: "Exeter prints a ladder: 1430 stands for A*AA, 1400 for AAA, 1370 for AAB, 1340 for ABB and 1310 for BBB. A subject the course asks for, such as mathematics or physics, still has to come from an AP exam or a college class. Its page names no entry year.",
          url: EXETER,
        },
        {
          at: "UCL",
          name: "Courses that ask ABB at A level",
          least: 1400,
          note: "With two AP exams at grades 5 and 4 and your high school diploma. ABB is the lowest step in UCL's table. Its other route is three AP exams at 5, 5 and 4, with no SAT. This is for 2027 entry.",
          url: UCL,
        },
        {
          at: "St Andrews",
          name: "For a score you send",
          least: 1320,
          note: "For entry in September 2027 and September 2028, St Andrews reads an SAT score only from applicants who send one, and 1320 is the minimum for a score that is sent. It counts your best section scores from different dates. On your school record it looks for three AP subjects at 4 or more, and some subjects ask for a 5, such as AP Calculus BC for Mathematics, Physics or Computer Science.",
          url: ST_ANDREWS,
        },
        {
          at: "Edinburgh",
          name: "650 in Reading and Writing, 620 in Math",
          least: 1290,
          note: "With two AP exams at grade 4 or more in contrasting subjects. If you follow the U.S. curriculum outside the United States, as at an American school in the UK, Edinburgh asks for AP exams: three at 4 or more, or two with this SAT score. It counts your best section scores from different dates. Its page names no entry year.",
          url: EDINBURGH,
        },
      ],
    },
    plan: {
      headline: "The SAT date that misses your exams",
      text: "The SAT's spring dates and the UK's exam season overlap. College Board's site doesn't set them side by side, and its center search shows one date at a time. Pick your exams to see which test day misses them, and which centers run it.",
      door: "Find the SAT date that misses your exams",
      ask: "Which exams are you sitting in summer 2027?",
      season: ["2027-03-01", "2027-06-30"],
      fits: { clear: "Clear", tight: "Tight", clash: "Inside your exams" },
      paths: [
        {
          id: "alevel",
          label: "AS or A levels",
          exams: {
            key: "AS and A level exams: May 10 to June 22",
            from: "2027-05-10",
            to: "2027-06-22",
          },
          days: {
            [MARCH]: ["clear", "Nine weeks before the first paper."],
            [MAY]: ["tight", "Nine days before the first paper on May 10."],
            [JUNE]: ["clash", "In the fourth week of exams, which run to June 22."],
          },
          picks: [
            {
              day: MARCH,
              text: "It is the one spring date well clear of your papers, and the one with the most centers: 24. If it comes too soon, the next test after your exams is expected on August 28, 16 days after A level results on August 12.",
            },
          ],
          after:
            "Registration for March 6 has closed. The next test clear of your papers is expected on August 28, 16 days after A level results on August 12.",
        },
        {
          id: "gcse",
          label: "GCSEs",
          exams: { key: "GCSE exams: May 10 to June 18", from: "2027-05-10", to: "2027-06-18" },
          days: {
            [MARCH]: ["clear", "Nine weeks before the first paper."],
            [MAY]: ["tight", "Nine days before the first paper on May 10."],
            [JUNE]: ["clash", "In the fourth week of exams, which run to June 18."],
          },
          picks: [
            {
              day: MARCH,
              text: "It is the one spring date well clear of your papers, and the one with the most centers: 24. If it comes too soon, the next test after your exams is expected on August 28, 9 days after GCSE results on August 19.",
            },
          ],
          after:
            "Registration for March 6 has closed. The next test clear of your papers is expected on August 28, 9 days after GCSE results on August 19.",
        },
        {
          id: "scotland",
          label: "National 5, Highers or Advanced Highers",
          exams: {
            key: "Scottish exams: April 26 to June 3",
            from: "2027-04-26",
            to: "2027-06-03",
          },
          days: {
            [MARCH]: ["clear", "Seven weeks before the first exam."],
            [MAY]: ["clash", "In the first week of exams, which began on April 26."],
            [JUNE]: [
              "tight",
              "Two days after the last exam on the timetable, with one center in Scotland, in Aberdeen.",
            ],
          },
          picks: [
            {
              day: MARCH,
              text: "It comes before the exams begin, and two centers in Scotland are listed for it: Aberdeen and Musselburgh. May 1 has three centers in Scotland, but it falls inside the exam timetable.",
            },
            {
              day: JUNE,
              text: "Registration for March 6 has closed, and May 1 falls inside your exams. June 5 comes two days after the last exam on the timetable. Aberdeen is the only center in Scotland listed for it.",
            },
          ],
          after:
            "Registration for the spring dates has closed. The next test is expected on August 28.",
        },
        {
          id: "none",
          label: "No public exams",
          free: "No GCSE, A level or Scottish exam stands in your way in spring 2027. Your school sets its own mocks and end-of-year exams, so set its calendar beside these dates.",
          days: {
            [MARCH]: ["clear", "The most centers: 24."],
            [MAY]: ["clear", "23 centers, and none in the north of England."],
            [JUNE]: ["clear", "The fewest centers: 17."],
          },
          picks: [
            {
              day: MAY,
              text: "With no public exam in the way, a first sitting on May 1 leaves June 5 and the test expected on August 28 for a second try before the autumn's U.S. application deadlines. If you live in the north of England, look at March 6 or June 5: no center there is listed for May 1.",
            },
            {
              day: JUNE,
              text: "Registration for May 1 has closed. June 5 is the last test before the summer, and the one expected on August 28 is left for a second try before the autumn's U.S. application deadlines.",
            },
          ],
          after:
            "Registration for the spring dates has closed. The next test is expected on August 28, before the autumn's U.S. application deadlines.",
        },
      ],
      sit: "Sit {day}.",
      by: "Register by {when}, London time.",
      weeks: "{n} weeks from today.",
      planFor: "Get a study plan for {day}",
      centers: {
        headline: "Every UK test center, by date",
        text: "College Board listed 24 centers for March 6, 23 for May 1 and 17 for June 5 when we read its lists on December 27, 2026. Most are independent schools, and the lists don't say how many seats each has left: search for a seat before you plan around one.",
        column: "Center",
        listed: "Listed",
        none: "Not listed",
        regions: [
          {
            name: "London",
            list: [
              at("Southbank International School", ...ALL),
              at("International School of London", ...ALL),
              at("University College School", ...ALL),
            ],
          },
          {
            name: "Around London",
            list: [at("ACS Hillingdon", ...ALL), at("ACS Cobham", ...ALL), at("ACS Egham", ...ALL)],
          },
          {
            name: "South and east of England",
            list: [
              at("St Clare's, Oxford", ...ALL),
              at("Lancing College", ...ALL),
              at("Gresham's School, Holt", ...ALL),
              at("Haileybury, Hertford", MARCH, MAY),
              at("Wellington College, Crowthorne", MARCH, MAY),
              at("Norwich School", MARCH, MAY),
              at("Kingham Hill School, Oxfordshire", MARCH),
              at("Beech Grove School, Nonington", JUNE),
            ],
          },
          {
            name: "West of England and the Midlands",
            list: [
              at("Wycliffe College, Stonehouse", ...ALL),
              at("Millfield, Street", MARCH, MAY),
              at("Malvern College", MARCH, MAY),
              at("Clifton College, Bristol", MARCH),
              at("Shrewsbury School", MAY),
              at("Oakham School, Rutland", MAY),
            ],
          },
          {
            name: "North of England",
            list: [
              at("Scarisbrick Hall, Ormskirk", MARCH, JUNE),
              at("Ashville College, Harrogate", MARCH, JUNE),
            ],
          },
          {
            name: "Scotland",
            list: [
              at("International School Aberdeen", ...ALL),
              at("Loretto School, Musselburgh", MARCH, MAY),
              at("Gordonstoun, Moray", MAY),
            ],
          },
          {
            name: "Wales",
            list: [
              at("Atlantic College, Llantwit Major", ...ALL),
              at("Westbourne School, Penarth", ...ALL),
            ],
          },
          {
            name: "Northern Ireland",
            list: [at("South Eastern Regional College, Lisburn", ...ALL)],
          },
        ],
        gaps: "No center is listed in Manchester, Birmingham, Leeds, Liverpool, Newcastle, Glasgow, Edinburgh or Cardiff on any of the three dates. The nearest listed are in Ormskirk and Harrogate for the north of England, Musselburgh for Edinburgh and Penarth for Cardiff.",
      },
    },
    use: {
      headline: "What UK universities do with your score",
      list: [
        {
          name: "Cambridge",
          rule: "Says a U.S. high school diploma alone isn't suitable preparation, and that students typically show it with AP exams together with the SAT or the ACT. The SAT minimum is 1500 with 750 in Math for the sciences and Economics, and 1460 with 730 in Reading and Writing for every other course, for 2027 entry.",
          url: CAMBRIDGE,
        },
        {
          name: "UCL",
          rule: "Sets a score for each A level offer, for 2027 entry: 1500 for A*A*A, 1470 for A*AA and 1440 for AAA, each with two AP exams at grade 5; then 1440 for AAB and 1400 for ABB, each with AP exams at 5 and 4. Every one also needs the high school diploma.",
          url: UCL,
        },
        {
          name: "LSE",
          rule: "Takes an SAT of 1450 or more for a course that asks A*AA or AAA, and 1400 or more for one that asks AAB, with a diploma grade average of at least 3.7. A degree with a mathematics requirement also asks for AP Calculus BC at grade 5. LSE says the diploma by itself isn't sufficient.",
          url: LSE,
        },
        {
          name: "Imperial College London",
          rule: "Gives two routes: five AP exams at grades 5, 5, 5, 4 and 4; or three AP exams at 5, 5 and 4 with a school-leaving qualification and either 1460 on the SAT or 31 on the ACT.",
          url: IMPERIAL,
        },
        {
          name: "Exeter",
          rule: "Prints an SAT score for each A level offer, from 1430 for A*AA down to 1310 for BBB, and lets it stand in place of AP exams and advanced classes as long as the course's subject requirements are met.",
          url: EXETER,
        },
        {
          name: "St Andrews",
          rule: "For entry in September 2027 and September 2028, reads SAT and ACT scores only from applicants who send them, and says it won't penalize an application without one. A score that is sent should be 1320 or more.",
          url: ST_ANDREWS,
        },
        {
          name: "Edinburgh",
          rule: "Lists five profiles for students in the United States. Two of them use the SAT: 1290 with 650 in Reading and Writing and 620 in Math, beside two AP exams at 4 or more, or beside a 3.3 grade average with two year-long advanced classes at B+. Medicine and Veterinary Medicine take the AP-only profile.",
          url: EDINBURGH,
        },
      ],
      ask: "A course can ask for more than its university's general page does, and only Cambridge's and UCL's pages name an entry year. Read the course's own page before you apply through UCAS.",
    },
    money: [
      {
        name: "Sutton Trust US Programme",
        rule: "A free program that helps state school students apply to U.S. universities. It is for students in Year 12 in England and Wales, S5 in Scotland or Year 13 in Northern Ireland who attend, and have always attended, a state-funded school, don't hold U.S. citizenship and come from a low-income family, which it says generally means a household earning £50,000 or less. The program pays all its costs, travel and residential events included. It says more than 650 of its students have been admitted to a U.S. university. Its page doesn't say whether it pays SAT fees, and gave no closing date for 2027 applications when we checked.",
        url: SUTTON,
      },
    ],
    school: {
      headline: "Which sitting counts: each university's rule",
      items: [
        [
          "Cambridge",
          "List every AP, SAT and ACT test you have sat and every score, retakes included. Cambridge says the Colleges may contact College Board or your school to confirm them. A score should be no more than 2 years old when you start.",
        ],
        [
          "Edinburgh",
          "Counts an SAT superscore: your best section scores, even from different dates. An ACT score has to come from one sitting.",
        ],
        ["St Andrews", "Says it superscores both the SAT and the ACT."],
        [
          "UCL and Imperial",
          "Their pages for U.S. qualifications don't say whether sections from different dates are combined. Ask before you count on it.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in the United Kingdom",
      clash: {
        [MARCH]:
          "Clear of public exams everywhere in the UK. It is the date with the most centers: 24.",
        [MAY]:
          "Nine days before the first GCSE and A level paper on May 10. In Scotland it falls inside the exams, which run from April 26 to June 3.",
        [JUNE]:
          "Inside GCSEs, which end on June 18, and A levels, which end on June 22, with June 23 kept free as the contingency day. It comes two days after Scotland's last exam, and it has the fewest centers: 17.",
      },
      best: {
        text: "March 6 is the spring date that misses every public exam. After the exams, College Board expects a test on August 28: 16 days after A level results on August 12, and 9 days after GCSE results on August 19.",
        until: MARCH,
      },
      centers:
        "College Board listed 24 test centers in the UK for March 2027, 23 for May and 17 for June. Most are independent schools, and none is in Manchester, Birmingham, Glasgow or Edinburgh. The table further up names every one, by date.",
      cities: [
        "London",
        "Oxford",
        "Aberdeen",
        "Lisburn",
        "Penarth",
        "Llantwit Major",
        "Ormskirk (March and June)",
        "Harrogate (March and June)",
        "Musselburgh (March and May)",
        "Norwich (March and May)",
        "and 16 more places",
      ],
      pay: "The fee is set in U.S. dollars, so your bank or card decides what it comes to in pounds. No center in the UK is on College Board's list of centers that add $24.",
      id: "Bring a photo ID that hasn't expired: your passport, or the card of the school you attend now. It has to be the original, not a copy or a picture on your phone, and your name must match your admission ticket exactly. From age 21, a school card isn't accepted.",
    },
    questions: [
      [
        "I'm taking A levels. What is my SAT score for?",
        "For the U.S. universities you apply to. A UK university makes an A level, Higher or IB student its offer on those grades, and the SAT scores on this page are what each one prints for applicants with a U.S. diploma. Pick a subject in the list at the top to see the scores U.S. programs report.",
      ],
      [
        "What about Oxford?",
        "Oxford's page of international qualifications is longer than we could read through to its entry for the United States, so we print no Oxford score rather than one from memory. Read that entry on Oxford's own admissions pages before you apply.",
      ],
      [
        "Can one score serve a UK and a U.S. application?",
        "Yes. It is the same test and the same score, and each university reads it by its own rule. Edinburgh and St Andrews count your best sections from different dates, and Cambridge asks you to list every sitting.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "EducationUSA advises students who want to study in the United States. In the UK its center is at the US-UK Fulbright Commission in London, which also runs USA College Day, a fair of U.S. universities.",
      link: ["EducationUSA in London", "https://educationusa.state.gov/node/587"],
    },
    checked: "Checked on December 27, 2026.",
  },
};
