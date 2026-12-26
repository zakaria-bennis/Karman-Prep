// Getting into a U.S. university from Kenya. Sources and confidence: docs/search/guides/kenya.md and
// acceptance.md. Agencies and people are never named: a license can lapse, and a court can clear someone.
import {
  ACTIVITIES,
  AFTER_YES,
  AGENTS,
  AID_PAPERS,
  ANY_OFFICIAL,
  APPLYING,
  APPLY_SOON,
  ASK_FOR_AID,
  CHANCES_TABLE,
  CHECK_THE_COLLEGE,
  CLOSING,
  CORNELL_STUDY,
  CSS_PROFILE,
  DEPOSIT,
  ENGLISH_YEARS,
  FEE_WAIVER,
  FOUR_YEARS,
  FREE_TO_APPLY,
  FULL_NEED,
  HARVARD_GRADES,
  KARMAN_TEST,
  LATE,
  LATE_UNTIL,
  NEED,
  NEED_LISTS,
  NEXT_TEST,
  NO_GPA,
  NOT_YOUR_WORK,
  PATTERN,
  SAME_MONEY,
  SAT_REQUIRED,
  SOCIAL_MEDIA,
  STILL_OPEN,
  TRAVEL_BAN,
  TWO_TEACHERS,
  UC,
  UC_COST,
  UC_NO_SAT,
  UCAS,
  VISA_FEES,
  WASHINGTON_AND_LEE,
  YOUR_MIDNIGHT,
  scoreAwards,
} from "./shared";
import type { Guide } from "./types";

const CHARTER =
  "https://www.knec.ac.ke/wp-content/uploads/2026/07/8th-Edition-Service-Charter-2026-English.pdf";

export const KENYA_GUIDE: Guide = {
  slug: "kenya",
  updated: "2026-12-24",
  title: "Get into a U.S. university from Kenya | Karman Prep",
  description:
    "For KCSE and A Level students in Kenya: when to apply, acceptance rates, full aid, free programs such as KenSAP, licensed agents, and the visa.",
  headline: "How to get into a U.S. university from Kenya",
  lede: "When to apply around KCSE, what your chances are, who pays, and who to trust. It's for students in Form Four, for those who've just finished, and for their parents.",
  holds:
    "applying before or after KCSE, acceptance rates, full aid, free programs, how to check an agent's license, a calendar and the visa",
  door: "Applying to the United States? Read our guide for students in Kenya",
  sections: [
    {
      id: "start",
      title: "The months after KCSE",
      blocks: [
        {
          p: "KCSE ends in November. Your results come in January. Then there's a long quiet stretch at home while everyone asks what you're going to do next.",
        },
        {
          p: "If you want to study in the United States, that stretch is worth more than it looks. Classes there start in August, so your KCSE results never come too late, and those free months are the best time you'll ever have for the SAT and your essays. [5,560 students from Kenya](https://opendoorsdata.org/wp-content/uploads/2026/12/OD_Kenya_Fact-Sheet-2026.pdf) were in the United States in 2025-26, more than in any year since 2018-19. Undergraduates are the largest group.",
        },
      ],
    },
    {
      id: "before-or-after",
      title: "Apply before KCSE, or after?",
      blocks: [
        { p: "You can do either. Both are normal." },
        {
          points: [
            [
              "In Form Four",
              "You apply with your school reports from Form One to Form Four, and send your KCSE result in January. You'd start university about nine months after your exams. The hard part is writing applications in Term 3, just before KCSE.",
            ],
            [
              "The year after KCSE",
              "You apply from August with your result already known, and start the August after that. You have time to study and write, and it's how [KenSAP](https://kensap.org/apply/) works. [Harvard](https://college.harvard.edu/admissions/apply/application-requirements) and [Princeton](https://admission.princeton.edu/apply/international-students) both have instructions for students who've already finished school.",
            ],
          ],
        },
        {
          p: "Before you leave school for good, ask two teachers and your principal if they'd write for you, and get your report forms stamped. It's much harder from home in March. Collect your school leaving certificate too.",
        },
        {
          p: "Whichever you choose, apply through [KUCCPS](https://kuccps.freshdesk.com/support/solutions/articles/47001288383-are-students-who-sat-kcse-examinations-in-previous-years-eligible-to-apply-) in the year you get your result. That gives you a place in Kenya to fall back on, and it can be harder to get one a year later.",
        },
        {
          p: "If you're in Grade 10 or 11, you'll have a different certificate. The [last KCSE is in 2027](https://www.standardmedia.co.ke/education/article/2001551672/knec-call-for-kcse-candidates-as-curtain-falls-on-8-4-4-education-system), so there's no resit after that, and the [new exam, KCBE](https://www.the-star.co.ke/news/2025-11-04-explainer-kcse-to-kcbe-new-era-of-national-exams), starts in 2028. We found no U.S. university that says how it will read it yet. Keep every report from Grade 10 on, because those marks count toward it.",
        },
        {
          p: "If you're taking A Levels, your results come in August. Apply with your IGCSE results and predicted grades.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: `We read the yearly reports of 40 U.S. universities, and none says how many students it admits from Kenya. The ${UC} does. For fall 2025, at least 55 students at schools in Kenya applied, and at least 29 got into one or more of its campuses. Berkeley took at least 3 of 32, and UCLA at least 3 of 37. These are small numbers, so don't read too much into them. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `If you're also thinking about the United Kingdom, [975 students in Kenya](${UCAS}) applied there by the usual route in 2025. Universities made offers on 68% of their applications, and 400 students were placed.`,
        },
        ...CHANCES_TABLE,
        {
          p: "You don't need an A to go. Some universities write down what they want from Kenya: [Western Kentucky](https://www-prod01.wku.edu/international/documents/kenya.pdf) asks for a C+ average in academic subjects, and [Northern Iowa](https://admissions.uni.edu/node/4870) for a B. What you will need is a way to pay, which is the next part.",
        },
      ],
    },
    {
      id: "cost",
      title: "Paying for it",
      blocks: [
        NEED,
        { points: [...NEED_LISTS, scoreAwards("kenya")] },
        FULL_NEED,
        {
          list: [
            ASK_FOR_AID,
            FREE_TO_APPLY,
            FEE_WAIVER,
            AID_PAPERS,
            CSS_PROFILE,
            "**HELB won't pay for this.** Its undergraduate loan is for [universities in the East African Community](https://www.helb.co.ke/helb-products/helb-loans/undergraduate-loans/). We found no county or constituency bursary that pays for a U.S. degree either.",
            "**Pay the university itself.** Kenya lets you send money abroad through your bank. Above $10,000 it will ask for [papers that show what it's for](https://www.trade.gov/country-commercial-guides/kenya-trade-financing), such as your admission letter and the invoice.",
          ],
        },
      ],
    },
    {
      id: "programs",
      title: "Free programs in Kenya",
      blocks: [
        {
          p: "A few programs here help strong students apply, and charge nothing for it. They're small, so try for them and keep your own plan going too.",
        },
        {
          list: [
            "[KenSAP](https://kensap.org/apply/) takes 15 to 20 students a year who've finished KCSE with an A- or better and a B in English. It opens in mid-January, and you have 72 hours to return the form.",
            "[Zawadi Africa](https://www.zawadiafrica.org/apply-now/) is for girls with an A or A- who need financial help. Its 2026 round closed in March. The 2027 dates aren't out, so look in February.",
            "**Equity Leaders Program** chooses top KCSE students itself. It says [121 of its scholars](https://citizen.digital/article/121-scholars-under-the-equity-leaders-program-join-top-global-universities-n387907), 86 of them Kenyan, won full funding at universities in 16 countries in the 2025-26 round.",
            {
              text: "[UWC Kenya](https://ke.uwc.org/how-to-apply/eligibility-criteria) offers two years of school abroad before university, for students who've just finished Form Four or Grade 10 and won't turn 19 before September 2027. It closes on December 31. A place doesn't come with aid, which depends on need.",
              until: "2026-12-31",
            },
            {
              text: "[African Leadership Academy](https://www.africanleadershipacademy.org/apply/) is a two-year school in Johannesburg, with aid based on need. It closes on January 15.",
              until: "2027-01-15",
            },
            {
              text: "[Yale Young African Scholars](https://africanscholars.yale.edu/admissions/application-timeline-deadlines) is a short program with no tuition, for students who finish school in late 2027 or late 2028. If you start Form Four in January, email Yale first to check that you can still apply. It closes on January 20.",
              until: "2027-01-20",
            },
          ],
        },
        {
          p: "Most students who go to the United States from Kenya don't come through one of these. If you have a B or a B+, your route is your own applications, and the rest of this guide is for you.",
        },
      ],
    },
    {
      id: "score",
      title: "Where a strong SAT score helps you",
      blocks: [
        SAT_REQUIRED,
        {
          p: "A reader in the United States may never have seen a KCSE result slip. They may not know that very few students in Kenya get a straight A, or what a B+ from your school took. Your SAT score is something they read every day.",
        },
        {
          p: `${WASHINGTON_AND_LEE} KCSE is one of those national systems. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "[KenSAP](https://kensap.org/about/) is honest about the hard part. Kenya dropped A Levels, so KCSE students meet the SAT with fewer years of secondary school than A Level students in other countries, and the hardest part is often Reading and Writing. Start there, and start early.",
        },
        NEXT_TEST,
        {
          p: `This is the part we do. ${KARMAN_TEST} [See the test dates that fall in your school holidays](/sat-prep/kenya#spw-taking).`,
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Kenya",
      blocks: [
        {
          points: [
            [
              "Your results",
              `Send your report forms from Form One to Form Four, and your KCSE result once you have it. ${NO_GPA}`,
            ],
            [
              "Proof of your KCSE",
              `Your printed certificate [may not come until December](https://kenyans.co.ke/news/130136-knec-directs-2025-kcse-candidates-collect-certificates-sub-county-offices), after classes begin. KNEC also sells an [e-certificate](https://www.kenyans.co.ke/news/125897-knec-rolls-out-2025-kcse-e-certificates-how-download) for KSh 1,500. Last year's class could download it from early August, and you need a national ID. Before that, ask the university if it will take your result slip with a [confirmation from KNEC](${CHARTER}), which KNEC emails abroad for KSh 1,392.`,
            ],
            [
              "If your school has no counselor",
              `${ANY_OFFICIAL} A principal, deputy principal or class teacher can do it.`,
            ],
            [
              "Your teachers",
              `${TWO_TEACHERS} Show them what's expected, too. [KenSAP tells U.S. colleges](https://kensap.org/about/) that teachers here often write only a line or two, and may call a record-breaking student “Good.” A U.S. letter is usually a full page, with real stories, and warm praise is normal when it's true.`,
            ],
            [
              "Your activities",
              `${ACTIVITIES} Looking after younger brothers and sisters, working on the shamba or at the family stall, or leading prayers all belong there.`,
            ],
            [
              "English",
              `Many universities won't ask for a test, because you were taught in English. ${ENGLISH_YEARS} [Illinois State](https://IllinoisState.edu/downloads/admissions/english-waiver-guidelines.pdf) names Kenya in its rule. Others still want one, so check each page. If you apply a year after KCSE, ask if the rule still covers you.`,
            ],
          ],
        },
      ],
    },
    {
      id: "essay",
      title: "Writing your essay",
      blocks: [
        {
          p: "Many students think a U.S. essay has to be about hardship. It doesn't. If something hard shaped you, you can write about it, and if it didn't, nobody is waiting for it. Write about something you know from the inside: the matatu route whose every stage you know by heart, the school rule you'd change and why, the thing your grandmother says that you now believe.",
        },
        {
          p: `Write it the way you'd tell it to a friend, then read it aloud. Ask someone to check the spelling, but don't let anyone write it for you. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: `This works for two students who both start university in fall 2028: one going into Form Four in January, and one who finished KCSE in November and is taking the year to apply. ${PATTERN}`,
        },
        {
          calendar: [
            [
              "January 2027",
              "Take a practice SAT to find your starting score. If you've finished school, watch for KenSAP to open.",
            ],
            ["May 1, 2027", "A good first SAT. It falls on the last weekend of the April holiday."],
            [
              "By July 2027",
              "Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            ...APPLYING.slice(0, 1),
            [
              "By August 29, 2027",
              "If you're in Form Four, finish your essays and forms in the August holiday, above all if you board. Term 3 has no half-term, and KCSE is due from [November 8 to 26](https://www.kenyans.co.ke/news/129119-schools-open-january-4-education-ministry-releases-2027-school-calendar), with some orals and practicals probably in October. You can submit after your last paper.",
            ],
            ...APPLYING.slice(1, 5),
            [
              "January 2028",
              "If you took KCSE in 2027, send your result to every university the week you get it.",
            ],
            ...APPLYING.slice(5),
            ["May 1, 2028", "The last day to accept one offer."],
            AFTER_YES,
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "If you want to start in August 2027",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "If you took KCSE in November, the first dates come within days of your results, so don't build your plan on them. The ones from February on are more realistic. Most large scholarships close by February, though, so ask each university what aid is left.",
        },
        {
          p: "Taking the year is often the better choice here. You'd have three SAT dates that clash with nothing, time to write, and every scholarship deadline still ahead of you.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: `An offer isn't a visa. In 2023, the last year we could find a number for, [about 3 in 4](https://www.voanews.com/a/education-advocates-push-to-decrease-high-visa-denials-for-african-students-/7557339.html) student visa applicants from Kenya were refused. Across Africa it was [64% in 2025](https://www.insidehighered.com/news/global/international-students-us/2026/04/11/f-1-student-visa-refusals-surged-2025). It happens to strong students with strong offers. Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you plan to come home to. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Interviews are in Nairobi.** In December 2026 the wait for a student interview was [about a month](https://www.ellis.com/visa-appointment-wait-times). It gets longer in the middle of the year.",
            "**Check your form number.** The barcode on your DS-160 form has to [match the one you booked with](https://ais.usvisa-info.com/en-ke/niv/information/announcements), or you can lose the appointment.",
            SAME_MONEY,
            SOCIAL_MEDIA,
            FOUR_YEARS,
            "**Be careful where you travel before you fly.** Under an Ebola order in force in December 2026, people who aren't U.S. citizens can't enter if they were in [Uganda, DR Congo or South Sudan](https://www.federalregister.gov/documents/full_text/text/2026/12/14/2026-25288.txt) in the last 21 days. It keeps being renewed, so check again before August.",
            `**Your passport is what counts.** On the day we checked, Kenya wasn't on the [U.S. travel ban list](${TRAVEL_BAN}), but some of its neighbors were. If you study here on another passport, look for that country. Then read the [U.S. Embassy's page](https://ke.usembassy.gov/visas/) before you pay for anything.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "EducationUSA is the U.S. government's advising service, and its Kenya center is at the U.S. Embassy in Nairobi. We couldn't confirm its hours for 2027, so write first to nairobi@educationusa.org and ask how to see an adviser.",
        },
        ...AGENTS,
        {
          p: "Kenya gives you a way to check. Every agency that recruits students here needs a license from the Commission for University Education, and [the commission publishes the list](https://www.cue.or.ke/index.php?option=com_phocadownload&view=category&id=93:student-recruitment-agencies&Itemid=512). Look for the exact name, the branch and the date it runs out. In August 2026, 48 licenses on it had expired. Then email the university and ask if it works with that agency.",
        },
        {
          p: "Even a program with a familiar name can go wrong. In Uasin Gishu, families paid up to KSh 1 million each into a county-linked program for Finland and Canada. In July 2026 a court acquitted the three people charged over it, and [parents were still asking for their money](https://www.kenyans.co.ke/news/125655-protests-erupt-eldoret-finland-scholarship-victims-demand-refunds). Pay the university itself.",
        },
        CHECK_THE_COLLEGE,
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Decide with your family: apply in Form Four, or in the year after KCSE.",
            "Agree on what you can really pay each year, even if it's very little.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "Ask two teachers and your principal if they'd write for you.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
