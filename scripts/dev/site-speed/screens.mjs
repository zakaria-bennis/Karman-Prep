// Every screen of Karman, for every-screen.mjs: the public website and each portal, with the made-up person who
// opens it (`as`, sent as the kp-dev-as cookie; the people of docs/overnight/local-db.md). A portal's screens need a
// copy of the site built for production with the test accounts let in, as .github/workflows/page-speed.yml does in
// its own throwaway copy. `needs` names an address only the database in use can give (--fill name=value).
const pub = (name, path) => ({ area: "website", name, path });
const by = (area, as) => (name, path) => ({ area, name, path, as });

const pro = by("student", "dev_seed_student_pro");
const quiz = by("quiz", "dev_seed_student_pro");
const exam = by("exam", "dev_seed_student_pro");
const parent = by("parent", "dev_seed_parent");
const tutor = by("tutor", "dev_seed_tutor_david");
const outside = by("outside tutor", "dev_seed_affiliate_tutor");
const school = by("school", "dev_seed_riverton_admin");
const admin = by("admin", "dev_seed_admin");

export const SCREENS = [
  pub("Home", "/"),
  pub("Program", "/program"),
  pub("Private tutoring", "/private-tutoring"),
  pub("Private, choose a package", "/private-tutoring/start"),
  pub("Pricing", "/pricing"),
  pub("Guarantee", "/guarantee"),
  pub("Free practice test", "/free-practice-test"),
  pub("Schools", "/schools"),
  pub("For tutors", "/for-tutors"),
  pub("Teach", "/teach"),
  pub("Contact", "/contact"),
  pub("Call", "/call"),
  pub("FAQ", "/faq"),
  pub("About", "/about"),
  pub("Research", "/research"),
  pub("College scores", "/sat-scores-for-colleges"),
  pub("Reserve", "/reserve"),
  pub("Terms", "/terms"),
  pub("Privacy", "/privacy"),
  pub("Refunds", "/refunds"),
  pub("Cookies", "/cookies"),
  pub("Not found", "/no-such-page"),
  pub("Onboarding", "/onboarding"),
  pub("Sign in", "/auth/sign-in"),
  pub("Sign up", "/auth/sign-up"),
  pub("Join with a code", "/join"),
  pro("Home", "/dashboard/student"),
  pro("Library", "/dashboard/student?page=library"),
  pro("Homework", "/dashboard/student?page=homework"),
  pro("Progress", "/dashboard/student?page=progress"),
  pro("Mistake Log", "/dashboard/student?page=mistakes"),
  pro("Rewards", "/dashboard/student?page=rewards"),
  pro("Schedule", "/dashboard/student?page=schedule"),
  pro("Chat", "/dashboard/student?page=chat"),
  pro("Account", "/dashboard/student?page=account"),
  { ...pro("Home, Free and new", "/dashboard/student"), as: "dev_seed_student_fresh" },
  { ...pro("Home, Cohort", "/dashboard/student"), as: "dev_seed_student_cohort" },
  { ...pro("Home, Private", "/dashboard/student"), as: "dev_seed_student_private" },
  { ...pro("Chat, Private", "/dashboard/student?page=chat"), as: "dev_seed_student_private" },
  quiz("Daily 10", "/learn/daily-ten"),
  quiz("Practice", "/learn/practice/m-scatterplots"),
  quiz("Set", "/learn/set/m-scatterplots"),
  quiz("Strategy", "/learn/strategy/m-scatterplots"),
  { ...quiz("Level check", "/learn/diagnostic"), as: "dev_seed_student_fresh" },
  exam("Exams list", "/learn/tests"),
  exam("Exam, start page", "/learn/exam/2"),
  parent("Home", "/dashboard/parent"),
  parent("Progress", "/dashboard/parent?page=progress"),
  parent("Guarantee", "/dashboard/parent?page=guarantee"),
  // their child has classes; the other parent's has none, and their Schedule is Home
  by("parent", "dev_seed_parent_maya")("Schedule", "/dashboard/parent?page=schedule"),
  parent("Chat", "/dashboard/parent?page=chat"),
  parent("Account", "/dashboard/parent?page=account"),
  tutor("Today", "/tutor"),
  tutor("Students", "/tutor?page=students"),
  tutor("Schedule", "/tutor?page=schedule"),
  tutor("Homework", "/tutor?page=homework"),
  tutor("Chat", "/tutor?page=chat"),
  tutor("Pay", "/tutor?page=pay"),
  tutor("Account", "/tutor?page=account"),
  { ...tutor("One student", "/tutor?student={tutorStudent}"), needs: "tutorStudent" },
  { ...tutor("One class", "/tutor?class={cohort}"), needs: "cohort" },
  outside("Today", "/tutor"),
  outside("Students", "/tutor?page=students"),
  outside("Statuses", "/tutor?page=statuses"),
  outside("Code", "/tutor?page=code"),
  school("Overview", "/school/overview"),
  school("Today", "/school"),
  school("Classes", "/school/classes"),
  school("Homework", "/school/homework"),
  school("Teachers", "/school/teachers"),
  school("Billing", "/school/billing"),
  school("Account", "/school/account"),
  { ...school("One class", "/school/classes/{schoolClass}"), needs: "schoolClass" },
  { ...school("Class report", "/school/report/{schoolClass}"), needs: "schoolClass" },
  { ...school("Class board", "/school/board/{schoolClass}"), needs: "schoolClass" },
  admin("Today", "/admin"),
  admin("People", "/admin/people"),
  admin("Money", "/admin/money"),
  admin("Question bank", "/admin/bank"),
  admin("Applications", "/admin/applications"),
  admin("Schools", "/admin/schools"),
  admin("Cohorts", "/admin/cohorts"),
  admin("Private", "/admin/private"),
  admin("Emails", "/admin/emails"),
  admin("AI", "/admin/ai"),
  admin("Claims", "/admin/claims"),
  admin("Settings", "/admin/settings"),
  admin("Analytics", "/admin/analytics"),
];

/** The screens asked for, by area, by name or by both ("parent: Home"), all of them for "", with the addresses only
 *  this database knows. */
export function chosen(only = "", fill = "") {
  const list = only.split(",").filter(Boolean);
  const known = Object.fromEntries(
    fill
      .split(",")
      .filter(Boolean)
      .map((pair) => pair.split("="))
  );
  const asked = (s) => [s.area, s.name, `${s.area}: ${s.name}`].some((n) => list.includes(n));
  return SCREENS.filter((s) => !list.length || asked(s))
    .filter((s) => !s.needs || known[s.needs])
    .map((s) => ({ ...s, path: s.path.replace(/\{(\w+)\}/, (_, key) => known[key]) }));
}
