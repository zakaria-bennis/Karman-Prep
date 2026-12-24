// Getting into a U.S. university from Pakistan. Sources and confidence: docs/search/guides/pakistan.md and
// docs/search/guides/acceptance.md.
import type { Guide } from "./types";

const GRID = "https://content.commonapp.org/Files/ReqGrid.pdf";
const COMMON_APP =
  "https://www.commonapp.org/static/67884e7e31b6083ad9952a7f8a913ec0/Common-App-for-International_0.pdf";

export const PAKISTAN_GUIDE: Guide = {
  slug: "pakistan",
  title: "Get into a U.S. university from Pakistan | Karman Prep",
  description:
    "Acceptance rates for students from Pakistan and abroad, which universities give aid, what to send from FSc or A Levels, a month-by-month plan, and the visa.",
  headline: "How to get into a U.S. university from Pakistan",
  lede: "Your real chances, what it costs, what to send and when. It's written for students in FSc and A Levels, and for the parents helping them.",
  door: "Applying to the United States? Read our guide for students in Pakistan",
  sections: [
    {
      id: "start",
      title: "If nobody around you has done this",
      blocks: [
        {
          p: "Maybe your school has never sent a student to the United States. Your results are marks and grades, and the form asks for a GPA. One uncle says it's impossible, and an agent says it's easy if you pay him. It's hard to know who to believe.",
        },
        {
          p: "So we read what the universities themselves publish, and put the parts that matter to you in one place. It isn't impossible: [14,340 students from Pakistan](https://opendoorsdata.org/wp-content/uploads/2026/12/OD_Pakistan_Fact-Sheet-2026.pdf) studied in the United States in 2025-26, and 5,021 of them were undergraduates. It isn't easy either. What helps most is starting early and applying to the right mix of places.",
        },
      ],
    },
    {
      id: "chances",
      title: "What are your chances?",
      blocks: [
        {
          p: "Almost no U.S. university says how many students it admits from Pakistan. We read the yearly reports of 40, and none splits its numbers by country. We found one system that does, the [University of California](https://www.universityofcalifornia.edu/about-uc/information-center/admissions-source-school). For fall 2025, at least 198 students at schools in Pakistan applied, and at least 113 got into one or more of its campuses. Berkeley took at least 12 of 173, and UCLA at least 14 of 157. Read those numbers with care. Most of the students came from a few private schools, such as Aitchison and Karachi Grammar. A year at the Davis campus costs [about $77,000 to $97,000](https://www.ucdavis.edu/admissions/cost), and there's very little aid for international students. The University of California doesn't look at SAT scores now, and it's [deciding by mid-2027](https://www.universityofcalifornia.edu/academic-senate-review-admissions) whether to change that.",
        },
        {
          p: "The United Kingdom does publish it. In 2025, [2,570 students in Pakistan](https://www.ucas.com/node/470691) applied to British universities by the usual route, and universities made offers on 66% of their applications. In the end, 695 of them were placed. Cambridge is another story: [96 applied and 5 got an offer](https://www.undergraduate.study.cam.ac.uk/sites/default/files/2026-05/ug_admissions_statistics_2025_cycle.pdf).",
        },
        {
          p: "For the United States, the best guide is how many international students each university admits. These numbers come from the universities' own yearly reports.",
        },
        {
          chances:
            "First-year applicants living outside the United States, for fall 2025 (Harvard: fall 2024). Half of the first-year class scored between the two SAT numbers, counting every student who sent a score, not only international ones. Aid is for all international undergraduates.",
        },
        {
          p: "Look at how much changes from the top of the table to the bottom. Bowdoin admitted about 1 in 80 international applicants. Michigan State admitted almost 9 in 10. Start with money: work out what your family can pay each year, then look for universities that could cover the rest. From those, choose a few that are hard to get into, a few in the middle, and at least two that would probably admit you.",
        },
        {
          p: "Look at the last column too. The hardest universities to get into often give the most money. Some large public ones admit you easily and then ask you to pay nearly all of it.",
        },
      ],
    },
    {
      id: "score",
      title: "Where a strong SAT score helps you",
      blocks: [
        {
          p: "Some universities won't read your application without one. [Harvard](https://college.harvard.edu/admissions/apply/application-requirements), [Yale](https://admissions.yale.edu/standardized-testing), Brown and Cornell require the SAT or the ACT now. [Princeton](https://admission.princeton.edu/apply/standardized-testing) will too for students starting in fall 2028.",
        },
        {
          p: "Even where you can choose, a score does something your grades can't. Someone reading your application in the United States may not know your school or your board. They can't tell if 85% in your FSc is ordinary or the best result in your city. Your SAT score is measured the same way as everyone else's, so it gives them something they already know how to read.",
        },
        {
          p: "Admissions offices say this themselves. [Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) meets the full financial need of the international students it admits, and it tells students in national school systems abroad that they “should strongly consider submitting” a score if they can take the test. If you're in FSc, that means you. [Harvard](https://college.harvard.edu/admissions/apply/application-requirements) says schools around the world grade so differently that grades alone are hard to compare.",
        },
        {
          p: "[Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) studied the years when sending a score was a choice. In engineering, 30% of applicants had sent a score, but 61% of the students it admitted had. Students who send scores are often strong in other ways too. Even after allowing for grades and other factors, Cornell found that sending one made admission more likely. The study covers all applicants, not only international ones.",
        },
        {
          p: "A score won't replace your grades, your essays or your teachers' words. But your Matric or O Level results are already fixed, and your SAT score isn't. You can study for it, and you can take it again. If you're applying this winter, the next test is March 6, 2027. That's too late for January and February deadlines, but it could help at a university that decides later, so ask each one.",
        },
        {
          p: "This is the part we do. Karman's free practice test gives you a score out of 1600 and shows the skills costing you the most points, so you know what to work on first. [See the scores each program looks for](/sat-prep/pakistan), including IBA and LUMS at home.",
        },
        { test: "Take the free practice test" },
      ],
    },
    {
      id: "cost",
      title: "Paying for it",
      blocks: [
        {
          p: "The price on a university's website is the price before aid. Two words decide how much of it you might pay. At a need-blind university, asking for money doesn't affect whether you get in. At a need-aware one, it can.",
        },
        {
          points: [
            [
              "Need-blind, and meet your full need",
              "These include Harvard, [Yale](https://admissions.yale.edu/international), [Princeton](https://admission.princeton.edu/apply/international-students), [Brown](https://finaid.brown.edu/apply/first-year-international), [Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) and [Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid).",
            ],
            [
              "Need-aware, and meet your full need if they admit you",
              "These include Cornell, [Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/), [Lafayette](https://admissions.lafayette.edu/apply/international-students/), [Bates](https://www.bates.edu/admission/apply/international-students/), [Grinnell](https://www.grinnell.edu/admission/apply/international), [Vassar](https://www.vassar.edu/admission/apply/international) and [Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students).",
            ],
            [
              "A scholarship set by your score",
              "The University of Alabama and the University of Mississippi print a table of SAT scores and dollar amounts. [See what yours is worth](/sat-prep/pakistan#spw-worth).",
            ],
          ],
        },
        {
          p: "“Full need” is what the university works out your family can't pay. It isn't what your family says it can't pay, so talk about real numbers at home early.",
        },
        {
          list: [
            "**Ask for aid when you apply.** At Cornell, Washington and Lee, Vassar, Bates, Grinnell, Northwestern and others, if you don't ask then, you can't ask later.",
            `**Applying can be free.** [More than 650 colleges](${COMMON_APP}) on the Common App charge international students nothing. Bates, Grinnell, Macalester, Oberlin and Wooster are five of them.`,
            `**If there's a fee, ask for a waiver,** which means you don't pay it. Each college decides whether to accept one from international students, and [this table](${GRID}) shows which do. Harvard says asking won't count against you.`,
            "**Get the papers ready.** Families are usually asked for tax returns or a statement that they don't file, a letter from an employer, and bank statements.",
            "**The CSS Profile is free this season.** Many universities use this College Board form for aid. It's offline and [expected back on January 15](https://newsroom.collegeboard.org/securityupdate), with fees waived for this year's applications. If you started one before November 22 and didn't submit it, you'll have to start again. Bates, Grinnell, Macalester and Wooster have free forms of their own.",
          ],
        },
      ],
    },
    {
      id: "send",
      title: "What to send from a school in Pakistan",
      blocks: [
        {
          points: [
            [
              "Your results",
              "Ask your school to send your Matric and FSc Part I result cards, or your O Level results and predicted A Levels, with your school marks for this year. The form will ask for your GPA, an average on the U.S. scale. If your school doesn't give one, the Common App says to leave that box empty. Don't work one out yourself.",
            ],
            [
              "IBCC and WES",
              "None of the U.S. admission pages we read asks first-year applicants for IBCC attestation. Some want copies [stamped by your board](https://www.unt.edu/admissions/international/required-academic-credentials.html), a few ask for an outside evaluation of your marks, and others do it themselves. Don't pay for anything until a university on your list asks.",
            ],
            [
              "If your school has no counselor",
              `[The Common App says](${COMMON_APP}) you can invite any school official who has access to your academic records. A principal or vice principal is a good choice. Talk to them early, because they'll need to write about you and send your results.`,
            ],
            [
              "Your teachers",
              "Many universities ask for letters from two teachers of different subjects. Pick the two who know how you think, not the two with the biggest titles. Give them a month, and remind them of a project or a moment in class they could write about.",
            ],
            [
              "Your activities",
              "You don't need a list of clubs. [The Common App counts](https://www.commonapp.org/apply/first-year-students) jobs, hobbies and family responsibilities too. Tutoring your cousins, helping in a shop or looking after a grandparent all belong there.",
            ],
            [
              "English",
              "Rules differ. [Princeton](https://admission.princeton.edu/apply/international-students) doesn't need a test after three years at a school that teaches in English, and [Yale](https://admissions.yale.edu/standardized-testing) after two. [Texas State](https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/pakistan.html) wants one from every student in Pakistan. Ask your school for a letter saying it teaches in English.",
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
          p: "Your essay is the one place where nobody can compare you with a marks sheet. You don't need a tragedy or a prize. Write about something small that only you could write: an argument you changed your mind about, the thing you fix at home, the question you kept asking after class.",
        },
        {
          p: "Then read it aloud. If it doesn't sound like you, change it until it does. Let someone check your spelling, but don't let anyone write it. [The Common App treats](https://www.commonapp.org/fraud-policy) a copied essay, or AI writing passed off as yours, as fraud.",
        },
      ],
    },
    {
      id: "when",
      title: "What to do, and when",
      blocks: [
        {
          p: "This is for a student in the first year of FSc or A Levels now, starting university in fall 2028. The dates follow this year's pattern, because next year's aren't out yet. Check each one in August.",
        },
        {
          calendar: [
            [
              "This winter",
              "Register with EducationUSA. Take a practice SAT to find your starting score. Tell your school you plan to apply abroad.",
            ],
            [
              "Spring 2027",
              "Take the SAT for the first time, on [the date that misses your exams](/sat-prep/pakistan#spw-taking).",
            ],
            [
              "Summer 2027",
              "Choose 8 to 10 universities. Draft your main essay. Ask two teachers.",
            ],
            [
              "August 1, 2027",
              "The Common App opens. It's one form that hundreds of universities accept.",
            ],
            [
              "August to October 2027",
              "Take the SAT again if you need to. College Board expects tests on August 28, September 18 and October 9.",
            ],
            [
              "November 1 to 15, 2027",
              "Early deadlines. Early Decision is binding: if they admit you, you go there. Don't sign it until your family knows what it can pay.",
            ],
            [
              "November 2027 to February 2028",
              "Aid forms are due. At many universities that's the same day as your application, so write both dates down.",
            ],
            ["January 1 to 15, 2028", "Most regular deadlines."],
            ["Late March 2028", "Most answers arrive."],
            [
              "May 1, 2028",
              "The day to accept one offer. If you're in FSc, first ask in writing if you can start on your Part I marks, because Part II results may come after classes begin.",
            ],
            [
              "As soon as you accept",
              "Ask for your I-20, the form you need for a visa, and book your interview.",
            ],
          ],
        },
        {
          p: "On the Common App, a deadline ends at 11:59 p.m. where you are, not where the college is. Aid forms can work differently, so check them one by one.",
        },
      ],
    },
    {
      id: "late",
      title: "If you're in your last year now",
      blocks: [
        {
          p: "You still have time for fall 2027, but not everywhere. These universities take international first-year students after New Year. Check the date on the university's own page before you start, because lists like the Common App's can be wrong for international students.",
        },
        {
          list: [
            {
              text: "Bates: January 10, and it's free to apply.",
              until: "2027-01-10",
            },
            {
              text: "Grinnell, Macalester and Oberlin: January 15, and they're free to apply to. Grinnell and Oberlin want your aid form that day too, and Macalester by January 22. Use their own free forms and don't wait for the CSS Profile.",
              until: "2027-01-15",
            },
            {
              text: "[Wooster](https://wooster.edu/admissions/financial-aid/international-students): February 15, and it's free to apply. It looks for families who can pay 40% to 50% of the cost.",
              until: "2027-02-15",
            },
            {
              text: "[Michigan State](https://admissions.msu.edu/apply/international): April 1, or February 1 for an earlier answer.",
              until: "2027-04-01",
            },
            {
              text: "[Roanoke College](https://www.roanoke.edu/admissions/international_student_admissions/international_dates_and_deadlines): April 15, and it's free to apply.",
              until: "2027-04-15",
            },
            {
              text: "[University of Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/): May 3, with your documents by May 10. The fee is $90.",
              until: "2027-05-03",
            },
            "[Iowa State](https://www.iastate.edu/admission-and-aid/admissions/international-students): no fixed deadline, but it wants a bank statement showing at least $49,300.",
          ],
        },
        {
          p: "Two warnings. Most large scholarships close by February, and a visa can take months. And if you sit FSc Part II in 2027, your result may come after classes begin: in 2026 [the Federal Board](https://www.fbise.edu.pk/notifications/Result_hssc_first_annual_2026.pdf) set its results for September 9. Ask each university, before you pay a deposit, if it will let you start on your Part I marks.",
        },
        {
          p: "Waiting a year is also a real choice. It gives you time for a better score, a better list and every scholarship deadline.",
        },
      ],
    },
    {
      id: "visa",
      title: "The visa",
      blocks: [
        {
          p: "An offer isn't a visa. In 2025, [about 7 in 10](https://monitor.icef.com/2026/04/visa-rejections-climb-in-the-us-for-international-students-from-key-markets-including-india/) student visa applicants from Pakistan were refused. That's a hard number, and you should know it before your family spends money. Be ready to explain, in your own words, why you chose this university, how you'll pay, and what you'll do afterwards. Before you pay a deposit to hold your place, ask if you get it back when a visa is refused.",
        },
        {
          p: "After you accept an offer, the university checks that you can pay and sends you a form called the I-20. Then you pay two U.S. government fees: [$350 for SEVIS](https://www.ice.gov/sevis/i901), the student record system, and [$185 for the visa](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1). A 2025 law adds another fee of at least $250 when a visa is issued. Some consulates have [reportedly started charging it](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/), so have it ready.",
        },
        {
          list: [
            "**Apply as soon as you have your I-20.** The U.S. State Department has [warned of longer waits](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/) under an order signed in December 2026.",
            "**Interviews are in Islamabad or Karachi.** [Lahore's consulate](https://tribune.com.pk/story/2617148/us-to-resume-regular-karachi-lahore-consular-services-from-july-20) now serves U.S. citizens only.",
            "**Bring the same proof of money** you showed the university.",
            "**Your social media is part of it.** Applicants are asked for the accounts they've used in the last five years, and [told to set them to public](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/).",
            "**Rules change quickly.** On the day we checked, Pakistan wasn't on the [U.S. travel ban list](https://www.govinfo.gov/content/pkg/FR-2025-12-19/html/2025-23570.htm). Read the [U.S. Embassy's page](https://pk.usembassy.gov/visas/) before you pay for anything.",
          ],
        },
      ],
    },
    {
      id: "help",
      title: "Free help, and who to walk away from",
      blocks: [
        {
          p: "[EducationUSA Pakistan](https://www.educationusa.pk/signup/free-advising-services.cfm) is the U.S. government's advising service. It has centers in Islamabad, Lahore and Karachi, and seeing an adviser is free. Fill in its short form and one of them will look at your plans with you.",
        },
        {
          p: "Be careful with agents. [The U.S. government says](https://studyinthestates.dhs.gov/students/get-started/what-is-a-commission-based-recruiter) you don't need one to get a student visa. Walk away from anyone who:",
        },
        {
          list: [
            "says they can get you admitted. No agent can influence that.",
            "offers to write your essay or make a document for you. A false paper can cost you this visa and later ones.",
            "wants to keep your I-20, or gives the university their own email address in place of yours.",
          ],
        },
        {
          p: "Before you send any college money, check two things: that it's [accredited](https://ope.ed.gov/dapip/), and that it's [allowed to enroll international students](https://studyinthestates.dhs.gov/school-search).",
        },
      ],
    },
    {
      id: "week",
      title: "What to do this week",
      blocks: [
        {
          list: [
            "Sit down with your family and agree on what you can pay each year.",
            "Write down 8 to 10 universities that could cover the rest: some hard to get into, some in the middle, and two that would probably admit you.",
            "Register with EducationUSA. It takes a few minutes.",
            "Ask your principal who would send your results if you applied.",
            "Take one full practice SAT, so your plan starts from a real number.",
          ],
        },
        {
          p: "You don't have to do all of this at once, and you don't have to do it alone. If something here is unclear or out of date, [tell us](/contact) so we can fix it.",
        },
        { test: "Take the free practice test" },
      ],
    },
  ],
};
