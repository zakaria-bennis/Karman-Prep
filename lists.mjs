// Who looks at what.
const student = "/dashboard/student";
const PORTAL = ["homework", "library", "schedule", "progress", "mistakes", "rewards", "chat", "settings", "more", "account"].map((p) => `${student}?page=${p}`);
const LEARN = ["/learn/daily-ten", "/learn/time-trial", "/learn/diagnostic", "/learn/tests", "/learn/history", "/dashboard/student/scholarship"];
export const people = {
  student: [
    { id: "dev_seed_student_mid", pages: [...PORTAL, ...LEARN] },
    { id: "dev_seed_student_fresh", pages: [student, `${student}?page=library`, `${student}?page=progress`, `${student}?page=rewards`, "/onboarding"] },
    { id: "dev_seed_student_stuck", pages: [`${student}?page=homework`, `${student}?page=mistakes`] },
  ],
  others: [
    { id: "dev_seed_parent", pages: ["home", "progress", "guarantee", "chat", "schedule", "account", "day"].map((p) => `/dashboard/parent?page=${p}`) },
    { id: "dev_seed_tutor", pages: ["today", "students", "schedule", "homework", "statuses", "code", "chat", "pay", "account"].map((p) => `/tutor?page=${p}`) },
    { id: "dev_seed_riverton_admin", pages: ["/school", "/school/classes", "/school/homework", "/school/overview", "/school/teachers", "/school/billing"] },
    { id: "dev_seed_riverton_teacher", pages: ["/school", "/school/classes", "/school/homework"] },
    { id: "dev_seed_admin", pages: ["/admin", "/admin/people", "/admin/money", "/admin/money?tab=ledger", "/admin/money?tab=growth", "/admin/cohorts", "/admin/workshops", "/admin/private", "/admin/schools", "/admin/bank", "/admin/bank/review", "/admin/bank/reports", "/admin/claims", "/admin/leads", "/admin/emails", "/admin/ai", "/admin/settings", "/admin/tutors", "/admin/applications"] },
  ],
};
/** The site's own list (its sitemap), and an address that is not there. */
export async function visitorPages(base) {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const found = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, u]) => new URL(u).pathname);
  if (!found.length) throw new Error("the sitemap is empty");
  return [...new Set(["/", ...found, "/reserve", "/auth/sign-in", "/no-such-page"])];
}
