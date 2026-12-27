// Vietnam. Sources and confidence: docs/search/vietnam.md and docs/search/vietnam-local.md. Every number here was
// read a second time on the university's or the ministry's own page on December 27, 2026. A minimum to apply is
// a floor, not a cutoff: each one carries its year, because NEU and HUST printed new plans for 2027 and FTU and
// VNU-IS had not. The page never says the SAT is the only way in: every university here also admits on the
// graduation exam.
import type { Country } from "./types";
import { VIETNAM_VI } from "./vietnam.vi";

const HUST =
  "https://hust.edu.vn/uploads/sys/tuyen-sinh/2026_12/phuong-an-tuyen-sinh-dhbk-ha-noi-2027-final.pdf";
const NEU =
  "https://neu.edu.vn/tuyen-sinh-2027-dai-hoc-kinh-te-quoc-dan-du-kien-giam-chi-tieu-tuyen-sinh-bo-xet-diem-thi-danh-gia-tu-duy/";
const FTU = "https://thongtintuyensinh.ftu.edu.vn/admissions-methods";
const VNU_IS =
  "https://www.is.vnu.edu.vn/truong-quoc-te-thong-bao-thong-tin-du-kien-tuyen-sinh-dhcq-nam-2026/";

export const VIETNAM: Country = {
  slug: "vietnam",
  name: "Vietnam",
  door: "NEU, FTU and HUST by SAT, and the test date before your graduation exam",
  zone: "Asia/Ho_Chi_Minh",
  city: "Hanoi",
  cityIn: "Hà Nội",
  checked: "2026-12-27",
  en: {
    title: "SAT scores for NEU, FTU and HUST in Vietnam | Karman Prep",
    description:
      "For students in Vietnam: the SAT minimums at NEU, FTU and VNU-IS, HUST's SAT route for 2027, what a higher score adds in points, and the test date before the graduation exam.",
    headline: "SAT prep in Vietnam",
    lede: "Public universities in Vietnam admit Vietnamese students on an SAT score, and two of them rewrote their rules for 2027. See each minimum, what a higher score adds, and which test date fits around the graduation exam.",
    home: {
      label: "In Vietnam",
      how: "Each number is the minimum to apply with an SAT score, for the year beside it. It is a floor, not a cutoff: above it, students are ranked on a converted score. We found no SAT cutoff by program on a university's own page.",
      programs: [
        {
          at: "FTU",
          name: "Foreign Trade University, 2026 entry",
          least: 1380,
          note: "These are the rules for 2026: no plan for 2027 was on FTU's site when we checked. The SAT counted only together with an international language certificate. FTU turned the SAT into points out of 20: 1380 to 1390 gave 17.50, 1400 to 1420 gave 18.00, 1430 to 1470 gave 18.50, 1480 to 1490 gave 19.00, 1500 to 1520 gave 19.50, 1530 to 1540 gave 19.75, 1550 to 1570 gave 19.90 and 1580 to 1600 gave 20.00.",
          url: FTU,
        },
        {
          at: "NEU",
          name: "National Economics University, 2027 entry",
          least: 1300,
          note: "NEU's plan for 2027, published on December 1, 2026, sets a floor of 1300 out of 1600 for the SAT. In 2026 the floor was 1200. The plan is marked as expected, and it doesn't say yet how a score is converted or when to apply.",
          url: NEU,
        },
        {
          at: "VNU-IS",
          name: "VNU International School, 2026 entry, one program",
          least: 1100,
          note: "1100 out of 1600 admitted to one program only: Management, run with Keuka College (code QHQ80). You also needed 15 out of 30 in an interview. For its other programs an SAT score added bonus points: 1.0 from 1376, 1.25 from 1440 and 1.5 from 1520. These are the rules for 2026.",
          url: VNU_IS,
        },
      ],
    },
    use: {
      headline: "What universities do with your score",
      list: [
        {
          name: "Hanoi University of Science and Technology (HUST)",
          rule: "Its plan for 2027, dated December 1, 2026, has three routes for every admission code: its own thinking skills test (TSA), the graduation exam, and the SAT. You need a valid SAT score, sent to HUST under code 7740. The plan prints no minimum SAT score and doesn't say yet how a score is converted. A recognized foreign language certificate adds bonus points on the SAT route. It expects to admit 9,500 students.",
          url: HUST,
        },
        {
          name: "National Economics University (NEU)",
          rule: "For 2027 it names four routes: prize winners in national and international competitions, the HSA test of Vietnam National University, Hanoi with a floor of 85 out of 150, the SAT with a floor of 1300 out of 1600, and the 2027 graduation exam. It expects 8,000 places, nearly 1,000 fewer than in 2026, in 104 programs, 34 of them taught in English.",
          url: NEU,
        },
        {
          name: "Foreign Trade University (FTU)",
          rule: "In 2026 it added the SAT points to the points of your language certificate. For the integrated Computer Science, AI and Data Science programs it multiplied that sum by 4/3, and for the integrated Business Language programs it counted the language points twice. Its portal took SAT scores from May 25 to 5 p.m. on June 23.",
          url: FTU,
        },
      ],
      ask: "The plans for 2027 were still thin when we checked: neither NEU nor HUST had printed a conversion table or dates. Read each university's own notice again before you register for a test.",
    },
    money: [],
    school: {
      headline: "Sending your score: codes and rules",
      items: [
        ["HUST", "Code 7740. Its plan for 2027 asks for an SAT score that is still valid."],
        [
          "FTU",
          "Code 9055. In 2026 the score had to be sent before you registered on FTU's portal, and the test had to be less than 3 years old.",
        ],
        [
          "VNU International School",
          "Code 7853, the code of Vietnam National University, Hanoi. In 2026 the test had to be less than 2 years old on the day you applied.",
        ],
        [
          "NEU",
          "Its plan for 2027 gave no code and no rule on the age of a score when we checked.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Vietnam",
      clash: {
        "2027-03-06":
          "After semester 1, which ends before January 18, and about three months before the graduation exam.",
        "2027-05-01": "Nearly six weeks before the graduation exam, expected on June 11 and 12.",
        "2027-06-05":
          "Six days before the graduation exam, expected on June 11 and 12. In 2026, FTU stopped taking SAT scores on June 23.",
      },
      best: {
        text: "In grade 12, build around March 6: it leaves about three months before the graduation exam, expected on June 11 and 12. In grade 11, May 1 or June 5 gives you a first score, and the August test, expected on August 28, a second try.",
        until: "2027-03-06",
      },
      centers:
        "College Board listed 39 test centers in Vietnam for March 2027, 24 for May and 27 for June. Almost all are in Hanoi and Ho Chi Minh City: 18 and 12 in March. None was listed in Hue, Can Tho, Nha Trang or Vinh. On December 27, 10 of Hanoi's 18 March centers showed no free seat, so register early there.",
      cities: [
        "Hanoi",
        "Ho Chi Minh City",
        "Hai Phong",
        "Da Nang",
        "Hung Yen (March and June)",
        "Bien Hoa (March)",
      ],
      pay: "The fee is set in U.S. dollars, so your bank decides what it comes to in dong. No center in Vietnam is on College Board's list of centers that add $24.",
      id: "Bring your national ID card or your passport. Vietnam is one of the countries where College Board accepts nothing else, so a school ID won't get you in. It has to be the original and still valid, and your name must match your admission ticket.",
    },
    questions: [
      [
        "Is 1300 enough for NEU?",
        "It is enough to apply with an SAT score in 2027, and that is all the plan says so far. NEU calls 1300 a floor. In 2026 it converted SAT scores to a scale of 30, and the conversion for 2027 isn't out, so aim above the floor.",
      ],
      [
        "What is a higher score worth?",
        "FTU's table for 2026 shows it in points out of 20. 1390 gave 17.50 and 1400 gave 18.00, so ten SAT points could add half a point. Near the top the steps are smaller: 1540 gave 19.75 and 1600 gave 20.00.",
      ],
      [
        "Can I use one score in Vietnam and abroad?",
        "Yes. It is one test and one score. You send it to each university under its own College Board code: 7740 for HUST, 9055 for FTU and 7853 for Vietnam National University, Hanoi.",
      ],
      [
        "Do I bring my own laptop?",
        "Yes, a Windows or Mac laptop or an iPad, with the Bluebook app on it. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. A phone or your own Chromebook doesn't work. If you don't have one, you can ask College Board to lend you one: register, then ask at least 30 days before the test. An adult outside your family has to confirm your request, and approval isn't certain.",
      ],
    ],
    help: {
      text: "EducationUSA gives free advice to students who want to study in the United States. It has an advising center in Hanoi.",
      link: ["EducationUSA in Hanoi", "https://educationusa.state.gov/centers/pas-hanoi"],
    },
    checked: "Checked on December 27, 2026.",
  },
  vi: VIETNAM_VI,
};
