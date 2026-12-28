// The marketing site, sign-up and start, the student portal, and its quizzes and tests: half of the
// Page Studio's page list (see inventory.ts for what each field means).
import { HELD_PAGES } from "@/components/site/routes";
import type { StudioPage } from "./inventory";

const S = "src/app/(site)";
const STU = "src/app/dashboard/student";

function site(id: string, title: string, path: string, dir: string, hint?: string): StudioPage {
  return {
    id: `site.${id}`,
    area: "site",
    title,
    path,
    file: `${S}${dir}/page.tsx`,
    as: "visitor",
    hint: HELD_PAGES.includes(path) ? "Not open to visitors yet" : hint,
  };
}

function tab(id: string, title: string, hint?: string): StudioPage {
  return {
    id: `student.${id}`,
    area: "student",
    title,
    path: `/dashboard/student?page=${id}`,
    file: `${STU}/page.tsx`,
    as: "student",
    hint,
  };
}

export const PUBLIC_PAGES: readonly StudioPage[] = [
  // ── Marketing site ───────────────────────────────────────────
  site("home", "Home", "/", ""),
  site("program", "The program", "/program", "/program"),
  site("private", "Private tutoring", "/private-tutoring", "/private-tutoring"),
  site("pricing", "Pricing", "/pricing", "/pricing"),
  site("guarantee", "Guarantee", "/guarantee", "/guarantee"),
  site("free-test", "Free practice test", "/free-practice-test", "/free-practice-test"),
  site(
    "college-scores",
    "College SAT scores",
    "/sat-scores-for-colleges",
    "/sat-scores-for-colleges"
  ),
  site(
    "sat-scores-florida",
    "What a score is worth in Florida",
    "/sat-scores/florida",
    "/sat-scores/florida"
  ),
  site(
    "sat-scores-south-carolina",
    "What a score is worth in South Carolina",
    "/sat-scores/south-carolina",
    "/sat-scores/south-carolina"
  ),
  site(
    "sat-scores-west-virginia",
    "What a score is worth in West Virginia",
    "/sat-scores/west-virginia",
    "/sat-scores/west-virginia"
  ),
  site(
    "sat-scores-georgia",
    "What a score is worth in Georgia",
    "/sat-scores/georgia",
    "/sat-scores/georgia"
  ),
  site(
    "sat-scores-texas",
    "What a score is worth in Texas",
    "/sat-scores/texas",
    "/sat-scores/texas"
  ),
  site(
    "sat-scores-tennessee",
    "What a score is worth in Tennessee",
    "/sat-scores/tennessee",
    "/sat-scores/tennessee"
  ),
  site(
    "sat-scores-louisiana",
    "What a score is worth in Louisiana",
    "/sat-scores/louisiana",
    "/sat-scores/louisiana"
  ),
  site(
    "sat-scores-kentucky",
    "What KEES pays for a score in Kentucky",
    "/sat-scores/kentucky",
    "/sat-scores/kentucky"
  ),
  site(
    "sat-scores-alabama",
    "What a score pays in Alabama",
    "/sat-scores/alabama",
    "/sat-scores/alabama"
  ),
  site("sat-prep", "SAT prep outside the U.S.", "/sat-prep", "/sat-prep"),
  site(
    "sat-prep-country",
    "SAT prep in a country (Kenya shown)",
    "/sat-prep/kenya",
    "/sat-prep/[country]",
    "The same page for each country: its facts are its own"
  ),
  site(
    "sat-prep-language",
    "SAT prep in a country, in its own language (Bangla shown)",
    "/sat-prep/bangladesh/bn",
    "/sat-prep/[country]/[lang]"
  ),
  site(
    "us-universities-guide",
    "Admissions guide for a country (Pakistan shown)",
    "/sat-prep/pakistan/us-universities",
    "/sat-prep/[country]/us-universities"
  ),
  site(
    "us-universities-guide-language",
    "Admissions guide for a country, in its own language (Bangla shown)",
    "/sat-prep/bangladesh/bn/us-universities",
    "/sat-prep/[country]/[lang]/us-universities"
  ),
  site("faq", "FAQ", "/faq", "/faq"),
  site("about", "About", "/about", "/about"),
  site("research", "Research", "/research", "/research"),
  site("schools", "For schools", "/schools", "/schools"),
  site("tutors", "For tutors", "/for-tutors", "/for-tutors"),
  site("teach", "Teach at Karman", "/teach", "/teach"),
  site("contact", "Contact", "/contact", "/contact"),
  site("call", "Book a free call", "/call", "/call"),
  site("reserve", "Reserve a cohort seat", "/reserve", "/reserve"),
  site(
    "reserve-pay",
    "Reserve: pay",
    "/reserve/pay",
    "/reserve/pay",
    "Opens from a seat you reserved; alone it returns to Reserve"
  ),
  site(
    "reserve-welcome",
    "Reserve: welcome",
    "/reserve/welcome",
    "/reserve/welcome",
    "The page after paying for a seat"
  ),
  site("privacy", "Privacy policy", "/privacy", "/privacy"),
  site("terms", "Terms", "/terms", "/terms"),
  site("refunds", "Refunds", "/refunds", "/refunds"),
  site("cookies", "Cookies", "/cookies", "/cookies"),
  site("credits", "Picture credits", "/credits", "/credits"),
  site("missing", "Page not found", "/this-page-does-not-exist", "/[...missing]"),
  site("preview-home", "Next home page (preview)", "/preview/home", "/preview/home"),
  {
    id: "site.coming-soon",
    area: "site",
    title: "Coming soon (signed-out visitors)",
    path: "/coming-soon",
    file: "src/app/coming-soon/page.tsx",
    as: "visitor",
  },

  // ── Sign up and start ────────────────────────────────────────
  {
    id: "start.sign-in",
    area: "start",
    title: "Sign in",
    path: "/auth/sign-in",
    file: "src/app/auth/sign-in/[[...sign-in]]/page.tsx",
    as: "visitor",
    hint: "Signed in, it may send you on to your portal",
  },
  {
    id: "start.sign-up",
    area: "start",
    title: "Sign up",
    path: "/auth/sign-up",
    file: "src/app/auth/sign-up/[[...sign-up]]/page.tsx",
    as: "visitor",
    hint: "Signed in, it may send you on to your portal",
  },
  {
    id: "start.first-test",
    area: "start",
    title: "Your first test (after the free test page's sign-up)",
    path: "/onboarding/first-test",
    file: "src/app/onboarding/first-test/page.tsx",
    as: "student",
  },
  {
    id: "start.onboarding",
    area: "start",
    title: "Onboarding",
    path: "/onboarding",
    file: "src/app/onboarding/page.tsx",
    as: "student",
  },
  {
    id: "start.questionnaire",
    area: "start",
    title: "Questionnaire (after paying)",
    path: "/onboarding/questionnaire",
    file: "src/app/onboarding/questionnaire/page.tsx",
    as: "student",
    hint: "Only for Cohort and Private students",
  },
  {
    id: "start.join",
    area: "start",
    title: "Join with a code",
    path: "/join",
    file: "src/app/join/page.tsx",
    as: "student",
  },
  {
    id: "start.join-class",
    area: "start",
    title: "Join a class",
    path: "/join/class",
    file: "src/app/join/class/page.tsx",
    as: "student",
  },
  {
    id: "start.join-code",
    area: "start",
    title: "Join: invite link",
    path: "/join/[code]",
    file: "src/app/join/[code]/page.tsx",
    as: "student",
    hint: "Needs a real invite code: type it in the address bar",
  },
  {
    id: "start.join-pay",
    area: "start",
    title: "A parent pays for Pro",
    path: "/join/pay/[token]",
    file: "src/app/join/pay/[token]/page.tsx",
    as: "visitor",
    hint: "Needs a real link: a student sends one with Ask a parent to pay",
  },
  {
    id: "start.join-parent",
    area: "start",
    title: "Parent invite link",
    path: "/join/parent/[token]",
    file: "src/app/join/parent/[token]/page.tsx",
    as: "parent",
    hint: "Needs a real parent invite: type it in the address bar",
  },
  {
    id: "start.billing",
    area: "start",
    title: "Plans and billing",
    path: "/billing",
    file: "src/app/(site)/billing/page.tsx",
    as: "parent",
    hint: "A student is sent to Settings, Plan",
  },
  {
    id: "start.pay",
    area: "start",
    title: "Payment",
    path: "/checkout/pay",
    file: "src/app/(site)/checkout/pay/page.tsx",
    as: "student",
    hint: "Opens from a plan on Pricing, signed in; with nothing to pay it goes back to Pricing",
  },
  {
    id: "start.private",
    area: "start",
    title: "Private tutoring: start",
    path: "/private-tutoring/start",
    file: "src/app/(site)/private-tutoring/start/page.tsx",
    as: "visitor",
  },
  {
    id: "start.join-student",
    area: "start",
    title: "A parent's invite, for the student",
    path: "/join/student/[token]",
    file: "src/app/join/student/[token]/page.tsx",
    as: "student",
    hint: "Opens from the link in a parent's invite",
  },
  {
    id: "start.tutor-welcome",
    area: "start",
    title: "Tutor welcome",
    path: "/tutors/welcome",
    file: "src/app/tutors/welcome/page.tsx",
    as: "tutor",
  },

  // ── Student portal ───────────────────────────────────────────
  tab("library", "Library"),
  tab("progress", "Progress"),
  tab("mistakes", "Mistake Log"),
  tab("rewards", "Rewards"),
  tab("homework", "Homework", "Cohort and Private plans"),
  tab("schedule", "Schedule", "Private plan"),
  tab("chat", "Chat", "Cohort and Private plans"),
  tab("account", "Account and Settings"),
  {
    id: "student.welcome",
    area: "student",
    title: "Welcome (first visit)",
    path: "/dashboard/student?welcome=1",
    file: `${STU}/page.tsx`,
    as: "student",
  },
  {
    id: "student.scholarship",
    area: "student",
    title: "Scholarship",
    path: "/dashboard/student/scholarship",
    file: `${STU}/scholarship/page.tsx`,
    as: "student",
  },

  // ── Quizzes and tests ────────────────────────────────────────
  {
    id: "quiz.set",
    area: "quiz",
    title: "Skill set (8 questions)",
    path: "/learn/set/[skillId]",
    file: "src/app/learn/set/[skillId]/page.tsx",
    as: "student",
    samples: { skillId: "subSkill" },
  },
  {
    id: "quiz.practice",
    area: "quiz",
    title: "Skill practice",
    path: "/learn/practice/[skillId]",
    file: "src/app/learn/practice/[skillId]/page.tsx",
    as: "student",
    samples: { skillId: "catalogSkill" },
  },
  {
    id: "quiz.strategy",
    area: "quiz",
    title: "Strategy quiz",
    path: "/learn/strategy/[skillId]",
    file: "src/app/learn/strategy/[skillId]/page.tsx",
    as: "student",
    samples: { skillId: "skill72" },
  },
  {
    id: "quiz.domain",
    area: "quiz",
    title: "Domain quiz",
    path: "/learn/domain/[domainId]",
    file: "src/app/learn/domain/[domainId]/page.tsx",
    as: "student",
    samples: { domainId: "domain" },
  },
  {
    id: "quiz.photo",
    area: "quiz",
    title: "Photo of paper work (phone)",
    path: "/photo",
    file: "src/app/photo/page.tsx",
    as: "visitor",
    hint: "Opens from the code an explanation shows; without one it says the code has run out",
  },
  {
    id: "quiz.daily-ten",
    area: "quiz",
    title: "Daily 10",
    path: "/learn/daily-ten",
    file: "src/app/learn/daily-ten/page.tsx",
    as: "student",
  },
  {
    id: "quiz.daily",
    area: "quiz",
    title: "Daily challenge",
    path: "/learn/daily",
    file: "src/app/learn/daily/page.tsx",
    as: "student",
  },
  {
    id: "quiz.diagnostic",
    area: "quiz",
    title: "Diagnostic",
    path: "/learn/diagnostic",
    file: "src/app/learn/diagnostic/page.tsx",
    as: "student",
  },
  {
    id: "quiz.time-trial",
    area: "quiz",
    title: "Time trial",
    path: "/learn/time-trial",
    file: "src/app/learn/time-trial/page.tsx",
    as: "student",
  },
  {
    id: "quiz.tests",
    area: "quiz",
    title: "Full-length exams",
    path: "/learn/tests",
    file: "src/app/learn/tests/page.tsx",
    as: "student",
  },
  {
    id: "quiz.exam",
    area: "quiz",
    title: "Full-length exam",
    path: "/learn/exam/[form]",
    file: "src/app/learn/exam/[form]/page.tsx",
    as: "student",
    samples: { form: "examForm" },
    hint: "Three in any 7 days; the admin test switch lifts the limit",
  },
  {
    id: "quiz.lesson",
    area: "quiz",
    title: "Lesson (older skill map)",
    path: "/learn/reading/[nodeId]",
    file: "src/app/learn/[subject]/[nodeId]/page.tsx",
    as: "student",
    samples: { nodeId: "rwNode" },
  },
  {
    id: "quiz.history",
    area: "quiz",
    title: "Earlier learning history",
    path: "/learn/history",
    file: "src/app/learn/history/page.tsx",
    as: "student",
  },
  {
    id: "quiz.old-test",
    area: "quiz",
    title: "Practice test (old address)",
    path: "/learn/test/1",
    file: "src/app/learn/test/[form]/page.tsx",
    as: "student",
    redirects: "Full-length exams",
  },
];
