// What is true for every country's students, said once: a deadline, a fee or a policy that changes is
// corrected here and every guide follows. What is true for one country only stays in that country's file.
// Sources: docs/search/guides/acceptance.md and pakistan.md (read on December 24, 2026).
import type { Block } from "./types";

type Points = Extract<Block, { points: unknown }>["points"][number];
type List = Extract<Block, { list: unknown }>["list"][number];
type Calendar = Extract<Block, { calendar: unknown }>["calendar"][number];

export const COMMON_APP =
  "https://www.commonapp.org/static/67884e7e31b6083ad9952a7f8a913ec0/Common-App-for-International_0.pdf";
export const GRID = "https://content.commonapp.org/Files/ReqGrid.pdf";

/* ---------- chances ---------- */

export const UC =
  "[University of California](https://www.universityofcalifornia.edu/about-uc/information-center/admissions-source-school)";
export const UC_COST =
  "A year at the Davis campus costs [about $77,000 to $97,000](https://www.ucdavis.edu/admissions/cost), and there's very little aid for international students.";
export const UC_NO_SAT =
  "The University of California doesn't look at SAT scores now, and it's [deciding by mid-2027](https://www.universityofcalifornia.edu/academic-senate-review-admissions) whether to change that.";
export const UCAS = "https://www.ucas.com/node/470691";
export const CAMBRIDGE =
  "https://www.undergraduate.study.cam.ac.uk/sites/default/files/2026-05/ug_admissions_statistics_2025_cycle.pdf";

export const CHANCES_TABLE: readonly Block[] = [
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
];

/* ---------- the SAT ---------- */

export const SAT_REQUIRED: Block = {
  p: "Some universities won't read your application without one. [Harvard](https://college.harvard.edu/admissions/apply/application-requirements), [Yale](https://admissions.yale.edu/standardized-testing), Brown and Cornell require the SAT or the ACT now. [Princeton](https://admission.princeton.edu/apply/standardized-testing) will too for students starting in fall 2028.",
};
export const WASHINGTON_AND_LEE =
  "[Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) meets the full financial need of the international students it admits, and it tells students in national school systems abroad that they “should strongly consider submitting” a score if they can take the test.";
export const HARVARD_GRADES =
  "[Harvard](https://college.harvard.edu/admissions/apply/application-requirements) says schools around the world grade so differently that grades alone are hard to compare.";
export const CORNELL_STUDY: Block = {
  p: "[Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) studied the years when sending a score was a choice. In engineering, 30% of applicants had sent a score, but 61% of the students it admitted had. Students who send scores are often strong in other ways too. Even after allowing for grades and other factors, Cornell found that sending one made admission more likely. The study covers all applicants, not only international ones.",
};
export const NEXT_TEST: Block = {
  p: "If you're applying now, the next test is March 6, 2027, and you have to register by February 19. That's too late for January and February deadlines, but it could help at a university that decides later, so ask each one.",
  until: "2027-02-19",
};
export const KARMAN_TEST =
  "Karman's free practice test gives you a score out of 1600 and shows the skills costing you the most points, so you know what to work on first.";

/* ---------- money ---------- */

export const NEED: Block = {
  p: "The price on a university's website is the price before aid. Two words decide how much of it you might pay. At a need-blind university, asking for money doesn't affect whether you get in. At a need-aware one, it can.",
};
export const NEED_LISTS: readonly Points[] = [
  [
    "Need-blind, and meet your full need",
    "These include Harvard, [Yale](https://admissions.yale.edu/international), [Princeton](https://admission.princeton.edu/apply/international-students), [Brown](https://finaid.brown.edu/apply/first-year-international), [Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) and [Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid).",
  ],
  [
    "Need-aware, and meet your full need if they admit you",
    "These include Cornell, [Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/), [Lafayette](https://admissions.lafayette.edu/apply/international-students/), [Bates](https://www.bates.edu/admission/apply/international-students/), [Grinnell](https://www.grinnell.edu/admission/apply/international), [Vassar](https://www.vassar.edu/admission/apply/international) and [Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students).",
  ],
];
export const scoreAwards = (slug: string): Points => [
  "A scholarship set by your score",
  `The University of Alabama and the University of Mississippi print a table of SAT scores and dollar amounts. [See what yours is worth](/sat-prep/${slug}#spw-worth).`,
];
export const FULL_NEED: Block = {
  p: "“Full need” is what the university works out your family can't pay. It isn't what your family says it can't pay, so talk about real numbers at home early.",
};
export const ASK_FOR_AID =
  "**Ask for aid when you apply.** At Cornell, Washington and Lee, Vassar, Bates, Grinnell, Northwestern and others, if you don't ask then, you can't ask later.";
export const FREE_TO_APPLY = `**Applying can be free.** [More than 650 colleges](${COMMON_APP}) on the Common App charge international students nothing. Bates, Grinnell, Macalester, Oberlin and Wooster are five of them.`;
export const FEE_WAIVER = `**If there's a fee, ask for a waiver,** which means you don't pay it. Each college decides whether to accept one from international students, and [this table](${GRID}) shows which do. Harvard says asking won't count against you.`;
export const AID_PAPERS =
  "**Get the papers ready.** Families are usually asked for tax returns or a statement that they don't file, a letter from an employer, and bank statements. If your parents farm or run a small business, ask what the university accepts instead.";
export const CSS_PROFILE: List = {
  text: "**The CSS Profile is free this season.** Many universities use this College Board form for aid. It's offline and [expected back on January 15](https://newsroom.collegeboard.org/securityupdate), with fees waived for this year's applications. If you started one before November 22 and didn't submit it, you'll have to start again. Bates, Grinnell, Macalester and Wooster have free forms of their own.",
  until: "2027-03-01",
};

/* ---------- what to send ---------- */

export const NO_GPA =
  "The form will ask for your GPA, an average on the U.S. scale. If your school doesn't give one, the Common App says to leave that box empty. Don't work one out yourself.";
export const ANY_OFFICIAL = `[The Common App says](${COMMON_APP}) you can invite any school official who has access to your academic records.`;
export const TWO_TEACHERS =
  "Many universities ask for letters from two teachers of different subjects. Pick the two who know how you think, not the two with the biggest titles. Give them a month, and remind them of a project or a moment in class they could write about.";
export const ACTIVITIES =
  "You don't need a list of clubs. [The Common App counts](https://www.commonapp.org/apply/first-year-students) jobs, hobbies and family responsibilities too.";
export const ENGLISH_YEARS =
  "[Princeton](https://admission.princeton.edu/apply/international-students) doesn't need a test after three years at a school that teaches in English, and [Yale](https://admissions.yale.edu/standardized-testing) after two.";
export const NOT_YOUR_WORK =
  "[The Common App treats](https://www.commonapp.org/fraud-policy) a copied essay, or AI writing passed off as yours, as fraud.";

/* ---------- dates: fall 2028 entry ---------- */

export const PATTERN =
  "The dates follow this year's pattern, because next year's aren't out yet. Check each one in August.";
export const APPLYING: readonly Calendar[] = [
  ["August 1, 2027", "The Common App opens. It's one form that hundreds of universities accept."],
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
];
export const AFTER_YES: Calendar = [
  "As soon as you accept",
  "Ask for your I-20, the form you need for a visa, and book your interview.",
];
export const YOUR_MIDNIGHT: Block = {
  p: "On the Common App, a deadline ends at 11:59 p.m. where you are, not where the college is. Aid forms can work differently, so check them one by one.",
};

/* ---------- dates: still open for fall 2027 ---------- */

/** The last of these deadlines: the whole part leaves the guide after it. */
export const LATE_UNTIL = "2027-05-03";

export const STILL_OPEN: Block = {
  p: "You still have time for fall 2027, but not everywhere. These universities take international first-year students after New Year. Check the date on the university's own page before you start, because lists like the Common App's can be wrong for international students.",
};
export const LATE: readonly List[] = [
  { text: "Bates: January 10, and it's free to apply.", until: "2027-01-10" },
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
];

/* ---------- the visa ---------- */

export const REFUSALS =
  "https://monitor.icef.com/2026/04/visa-rejections-climb-in-the-us-for-international-students-from-key-markets-including-india/";
/** No rate is printed for one country there; 64% is the plain average of the region's countries. */
export const NORTH_AFRICA_REFUSALS =
  "One report puts the average for student visas across North African countries at [64% refused in 2025](https://shorelight.widen.net/s/gggtjq8lwp/sl_white-paper_beyond-the-interview_26_lr). Your own country's could be quite different.";
export const DEPOSIT =
  "Before you pay a deposit to hold your place, ask if you get it back when a visa is refused.";
export const VISA_FEES: Block = {
  p: "After you accept an offer, the university checks that you can pay and sends you a form called the I-20. Then you pay two U.S. government fees: [$350 for SEVIS](https://www.ice.gov/sevis/i901), the student record system, and [$185 for the visa](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1). A 2025 law adds another fee of at least $250 when a visa is issued. Some consulates have [reportedly started charging it](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/), so have it ready.",
};
export const APPLY_SOON =
  "**Apply as soon as you have your I-20.** The U.S. State Department has [warned of longer waits](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/) under an order signed in December 2026.";
export const SAME_MONEY = "**Bring the same proof of money** you showed the university.";
export const SOCIAL_MEDIA =
  "**Your social media is part of it.** Applicants are asked for the accounts they've used in the last five years, and [told to set them to public](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/).";
export const FOUR_YEARS =
  "**You may read that students can stay only four years.** That rule never started. A court [struck it down in November 2026](https://www.nafsa.org/legal-defense-DS), and the government could still appeal, so ask your university before you travel.";
export const TRAVEL_BAN = "https://www.govinfo.gov/content/pkg/FR-2025-12-19/html/2025-23570.htm";

/* ---------- help ---------- */

export const AGENTS: readonly Block[] = [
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
];
export const CHECK_THE_COLLEGE: Block = {
  p: "Before you send any college money, check two things: that it's [accredited](https://ope.ed.gov/dapip/), and that it's [allowed to enroll international students](https://studyinthestates.dhs.gov/school-search).",
};
export const CLOSING: readonly Block[] = [
  {
    p: "You don't have to do all of this at once, and you don't have to do it alone. If something here is unclear or out of date, [tell us](/contact) so we can fix it.",
  },
  { test: "Take the free practice test" },
];
