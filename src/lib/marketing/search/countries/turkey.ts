// Turkey. Sources and confidence: docs/search/turkey.md and docs/search/turkey-local.md. Every number here was
// read a second time on the university's, ÖSYM's or College Board's own page on December 27, 2026. The page is
// built around one fact the other countries' pages don't have: the SAT route into Turkish universities is the
// international one (yurt dışından öğrenci kabulü), for foreign nationals and for Turkish citizens who did all of
// high school abroad. A Turkish citizen at a high school in Turkey enters by YKS, and the page never lets a
// minimum look like a door for that student: `who` asks first, and each list says whose it is. A minimum is a
// floor. Koç's and METU's lists carry 2024 in their names, because that is the year their own pages still show.
// The address and the English say Turkey, the name students type in a search; the Turkish page says Türkiye.
import { TURKEY_TR } from "./turkey.tr";
import type { Country } from "./types";

const WHO = "https://www.sabanciuniv.edu/en/undergraduate-admissions/requirements";
const KOC = "https://international.ku.edu.tr/undergraduate-programs/how-to-apply/";
const SABANCI = "https://iro.sabanciuniv.edu/en/required-examdiploma-list";
const SABANCI_AID = "https://www.sabanciuniv.edu/en/undergraduate-admissions/scholarships";
const BILKENT = "https://w3.bilkent.edu.tr/international/how-to-apply";
const BILKENT_AID =
  "https://w3.bilkent.edu.tr/international/scholarships-for-international-students";
const METU = "https://iso.metu.edu.tr/en/system/files/odtu_iso_requirements.pdf";
const BOGAZICI =
  "https://globalstudents.bogazici.edu.tr/en/pages/recognized-examinations-diplomas/3017";

const KOC_NOTE =
  "On the international route only. Koç's list of minimums still showed the tables of its 2024 intake when we read it, and its application for fall 2027 points to that same list, so read it again before you apply. Koç says candidates are evaluated in a holistic manner: the minimum makes you eligible, and no more.";

export const TURKEY: Country = {
  slug: "turkey",
  name: "Turkey",
  door: "Who can enter Koç, Sabancı or Boğaziçi by SAT, and the test date clear of YKS",
  zone: "Europe/Istanbul",
  city: "Istanbul",
  cityIn: "İstanbul",
  checked: "2026-12-27",
  en: {
    title: "SAT in Turkey: who can use it, and the scores | Karman Prep",
    description:
      "For students in Turkey (Türkiye): who can enter Koç, Sabancı, Bilkent, METU and Boğaziçi by SAT and who enters by YKS, each minimum score, and the SAT dates clear of YKS.",
    headline: "SAT prep in Turkey",
    lede: "In Turkey the SAT opens one of two doors, and your passport and your high school decide which. Pick your situation to see what your score is for, the minimum each university prints, and the test dates that keep clear of YKS.",
    who: {
      headline: "Which exam opens a Turkish university for you?",
      ask: "Pick the line that describes you. The list of scores under it follows your answer.",
      choices: [
        {
          label: "Turkish citizen, high school in Turkey",
          answer:
            "Turkish universities admit you through YKS, with your TYT and AYT results. The SAT route at Koç, Sabancı, Bilkent, METU and Boğaziçi is the international one, and it is closed to Turkish citizens who did all of high school in Turkey or Northern Cyprus, and to dual citizens whose first citizenship is Turkish. Your SAT score is for universities abroad: the lists below show what students admitted to U.S. programs scored, and further down you can see what a score pays at two U.S. universities.",
          opens: "abroad",
        },
        {
          label: "Turkish citizen, all of high school abroad",
          answer:
            "You can apply on the international route with an SAT score. The rule asks that you did the whole of high school in a country other than Turkey and Northern Cyprus, and in person: a diploma earned by distance education doesn't count. The list below shows the minimum each university prints.",
          opens: "home",
        },
        {
          label: "Foreign national, high school outside Turkey",
          answer:
            "You can apply on the international route with an SAT score, in your last year of high school or after it. The list below shows the minimum each university prints. Each one is a floor, and each university adds conditions of its own.",
          opens: "home",
        },
        {
          label: "Foreign national, high school in Turkey",
          answer:
            "It depends on when you enrolled. If you enrolled before the 2022-2023 school year, you can apply on the international route. If you enrolled in 2022-2023 or later, you can enter only with a YKS result, unless you are at an embassy school, at an international private school recognized as one by the Ministry of National Education, or came under one of the Ministry's projects.",
          opens: "home",
        },
      ],
      source: {
        text: "These are the Council of Higher Education's rules as Sabancı prints them for 2027-2028. Blue Card holders and citizens of Northern Cyprus have rules of their own there. Each university applies them in its own directive, so read the one you apply to.",
        link: ["Sabancı's conditions for 2027-2028", WHO],
      },
    },
    home: {
      label: "In Turkey",
      how: "This list is for the international route only: foreign nationals, and Turkish citizens who did all of high school abroad. Each number is the minimum SAT total the university prints on its own page. It is a floor, not the score that gets you in: Bilkent and METU say that meeting it doesn't guarantee a place. We found no page where one of these universities prints the SAT scores of the students it admitted. A Turkish citizen at a high school in Turkey enters these universities by YKS.",
      programs: [
        { at: "Koç", name: "Medicine (2024 list)", least: 1450, note: KOC_NOTE, url: KOC },
        { at: "Koç", name: "Law (2024 list)", least: 1420, note: KOC_NOTE, url: KOC },
        {
          at: "Boğaziçi",
          name: "Engineering: with 700 in Math",
          least: 1350,
          note: "On the international route only. Boğaziçi asks its Faculty of Engineering applicants for 1350 out of 1600 and 700 out of 800 in Math, from one test date: it doesn't accept superscores. Its list carries no year, so read it again when its 2027 applications are announced.",
          url: BOGAZICI,
        },
        { at: "Koç", name: "Engineering (2024 list)", least: 1300, note: KOC_NOTE, url: KOC },
        {
          at: "Boğaziçi",
          name: "Science, and most other programs",
          least: 1300,
          note: "On the international route only. The Faculty of Science also asks for 700 out of 800 in Math. The Faculty of Education asks for 1200. Boğaziçi doesn't accept superscores, and its list carries no year.",
          url: BOGAZICI,
        },
        { at: "Koç", name: "Sciences (2024 list)", least: 1260, note: KOC_NOTE, url: KOC },
        {
          at: "METU",
          name: "Every program (2024 list)",
          least: 1200,
          note: "On the international route only. Engineering, Architecture and the science programs of Arts and Sciences also ask for 700 out of 800 in Math. METU counts an SAT result for 2 years and says that fulfilling these requirements doesn't guarantee admission. Its list was last updated in January 2024.",
          url: METU,
        },
        {
          at: "Koç",
          name: "Economics, social sciences, nursing (2024 list)",
          least: 1200,
          note: KOC_NOTE,
          url: KOC,
        },
        {
          at: "Sabancı",
          name: "Every program",
          least: 1100,
          note: "On the international route only. The 1100 has to come from one test date, taken in the last 2 years: Sabancı doesn't accept superscores. The SAT is one of several exams and diplomas on its list. Its College Board code is 7100.",
          url: SABANCI,
        },
        {
          at: "Bilkent",
          name: "Every program",
          least: 1000,
          note: "On the international route only. Bilkent says that meeting its minimums doesn't guarantee admission to a program, and it doesn't evaluate predicted scores: your result has to be out when you apply.",
          url: BILKENT,
        },
      ],
    },
    use: {
      headline: "What each university asks on the international route",
      list: [
        {
          name: "Koç University",
          rule: "Prints a minimum for each college: 1450 for Medicine, 1420 for Law, 1300 for Engineering, 1260 for Sciences and 1200 for the others. It doesn't accept an exam score that is more than 2 years old. The list still showed the tables of its 2024 intake when we read it.",
          now: {
            text: "Its application for fall 2027 points to that list. For the one program we opened, International Relations, the last day to apply is June 30, 2027.",
            until: "2027-06-30",
          },
          url: KOC,
        },
        {
          name: "Sabancı University",
          rule: "Asks for 1100 out of 1600 in every program, from one test date taken in the last 2 years. It doesn't accept superscores, which combine your best sections from different dates. Its College Board code is 7100.",
          now: {
            text: "It takes applications for 2027-2028 until August 27, 2027, at 4:00 p.m. Turkish time. June 5 is the last SAT before that.",
            until: "2027-08-27",
          },
          url: SABANCI,
        },
        {
          name: "Bilkent University",
          rule: "Asks for 1000 out of 1600. It doesn't evaluate predicted scores, so your result has to be out on the day you apply.",
          now: {
            text: "It takes applications for 2027-2028 from February 1 to July 16, 2027. June 5 is the last SAT before that.",
            until: "2027-07-16",
          },
          url: BILKENT,
        },
        {
          name: "Middle East Technical University (METU)",
          rule: "Asks for 1200, and for 700 out of 800 in Math at Engineering, Architecture and the science programs of Arts and Sciences. An SAT result counts for 2 years. Its list was last updated in January 2024. For 2026-2027 it took applications from June 1 to July 12, and its dates for 2027-2028 weren't out when we checked.",
          url: METU,
        },
        {
          name: "Boğaziçi University",
          rule: "Asks for 1350 with 700 in Math at Engineering, 1300 with 700 in Math at Science, 1200 at Education and 1300 everywhere else. It doesn't accept superscores. For 2026-2027 it took applications from April 6 to June 5, and its dates for 2027-2028 weren't out when we checked.",
          url: BOGAZICI,
        },
      ],
      ask: "None of this is for a Turkish citizen at a high school in Turkey, who enters these universities by YKS. If the route is yours, read the university's own page before you register for a test: two of these lists are from 2024.",
    },
    money: [
      {
        name: "Sabancı: every international applicant is considered",
        rule: "Sabancı evaluates every international applicant who meets its application requirements for a scholarship automatically. It says certain scores don't guarantee a scholarship level, that scholarships are limited at every level, and that early applicants have priority.",
        url: SABANCI_AID,
      },
      {
        name: "Bilkent: tuition waivers from 20% to 100%",
        rule: "Bilkent awards international students tuition waivers at five levels, from 20% to 100% in steps of 20%. It looks at high school grades and at national and international exam scores, and it prints no score for any level.",
        url: BILKENT_AID,
      },
    ],
    school: {
      headline: "From YKS to the SAT: what changes",
      items: [
        [
          "Wrong answers",
          "In YKS a quarter of your wrong answers is taken off your right ones, so you learn to leave a question blank. On the SAT, College Board's own advice is that it's better to guess than to leave a blank.",
        ],
        [
          "The calculator",
          "ÖSYM lets no calculator into the building. On the SAT you may use one through the whole Math section, and a Desmos graphing calculator is built into the test app. Learn it before test day.",
        ],
        [
          "How long it is",
          "In 2026 TYT lasted 165 minutes and AYT 180, on paper, over one weekend. The SAT lasts 2 hours and 14 minutes on your own laptop: 54 questions in Reading and Writing and 44 in Math.",
        ],
        [
          "How it's built",
          "Each SAT section comes in two modules, and how you do on the first sets how hard the second one is. Everything is in English, the math questions too.",
        ],
        [
          "How often",
          "YKS is given once a year. The SAT is given several times a year, so a second try doesn't cost you a year.",
        ],
        [
          "Which sitting counts",
          "U.S. universities set their own rule. On the international route in Turkey, Sabancı and Boğaziçi don't accept superscores: the whole total has to come from one test date.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Turkey",
      clash: {
        "2027-03-06":
          "Fifteen weeks before YKS. If you are sitting YKS too, this date leaves it the most room.",
        "2027-05-01": "Seven weeks before TYT on June 19 and AYT on June 20.",
        "2027-06-05":
          "Two weeks before TYT on June 19 and AYT on June 20. It is the last SAT before Bilkent's applications end on July 16 and Sabancı's on August 27.",
      },
      best: {
        text: "In grade 12 with YKS ahead, take the SAT in March or May: June 5 is two weeks before TYT. In grade 11, May 1 or June 5 gives you a first score, and the August test, expected on August 28, a second try before the U.S. early deadlines.",
        until: "2027-05-01",
      },
      centers:
        "College Board listed 101 test centers in Turkey for March 2027, 95 for May and 109 for June. About a third of them are in Istanbul, and Ankara and Izmir had at least 10 each on every date. The list reaches east to Erzurum, Van and Diyarbakır.",
      cities: [
        "Istanbul",
        "Ankara",
        "Izmir",
        "Bursa",
        "Antalya",
        "Eskişehir",
        "Kayseri",
        "Diyarbakır",
        "Malatya",
        "Mersin",
        "Adana",
        "Gaziantep",
        "Hatay",
        "Erzurum",
        "Van",
        "Sivas",
        "Tekirdağ",
        "Balıkesir",
        "Manisa",
        "Isparta",
        "Bodrum",
        "Marmaris",
        "Söke",
        "Denizli (March and June)",
        "Muş (March)",
        "Kocaeli (June)",
        "Bitlis (June)",
      ],
      pay: "The fee is set in U.S. dollars, so your bank decides what it comes to in lira. No center in Turkey is on College Board's list of centers that add $24.",
      id: "Bring a photo ID that hasn't expired: your identity card, your passport, or the card of the school you attend now. It has to be the original, not a copy or a picture on your phone, and your name must match your admission ticket exactly. If you travel to another country to test, bring your passport.",
    },
    questions: [
      [
        "I'm a Turkish citizen at a high school in Turkey. Can the SAT get me into Koç or Boğaziçi?",
        "No. Turkish universities admit you through YKS. Their SAT route is for foreign nationals and for Turkish citizens who did all of high school abroad. Your SAT score counts outside Turkey: U.S. universities read it, and two of them print what a score pays in scholarships.",
      ],
      [
        "Is 1100 enough for Sabancı?",
        "On the international route it is enough to apply, and no more than that. 1100 is the lowest total Sabancı accepts, from one test date. We found no page where it prints the scores of the students it admitted, and it says certain scores don't guarantee a scholarship level, so aim well above the floor.",
      ],
      [
        "Can I prepare for YKS and the SAT in the same year?",
        "The calendar allows it. The March 6 SAT is fifteen weeks before YKS and the May 1 SAT seven weeks before it. The two exams reward different habits, above all on wrong answers and the calculator, so give the SAT its own practice.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "EducationUSA advises students who want to study in the United States. In Turkey it has a center at the Turkish American Association in Ankara, and it lists another in Adana.",
      link: ["EducationUSA in Ankara", "https://educationusa.state.gov/node/17869"],
    },
    checked: "Checked on December 27, 2026.",
  },
  tr: TURKEY_TR,
};
