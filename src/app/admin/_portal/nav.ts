// The admin portal's menu and page names (pure, so it can be unit-tested).
// Thirteen places; the phone's bar holds the four he opens most and More (founder's order in the brief:
// Today, People, then money and the question bank he checks daily).

export type AdminPlace =
  | "today"
  | "people"
  | "money"
  | "classes"
  | "workshops"
  | "private"
  | "schools"
  | "questions"
  | "claims"
  | "leads"
  | "emails"
  | "ai"
  | "settings";

export interface AdminNavItem {
  place: AdminPlace;
  href: string;
  label: string;
}

export const ADMIN_MENU: readonly AdminNavItem[] = [
  { place: "today", href: "/admin", label: "Today" },
  { place: "people", href: "/admin/people", label: "People" },
  { place: "money", href: "/admin/money", label: "Money" },
  { place: "classes", href: "/admin/cohorts", label: "Classes" },
  { place: "workshops", href: "/admin/workshops", label: "Workshops" },
  { place: "private", href: "/admin/private", label: "Private" },
  { place: "schools", href: "/admin/schools", label: "Schools" },
  { place: "questions", href: "/admin/bank", label: "Questions" },
  { place: "claims", href: "/admin/claims", label: "Claims" },
  { place: "leads", href: "/admin/leads", label: "Leads" },
  { place: "emails", href: "/admin/emails", label: "Emails" },
  { place: "ai", href: "/admin/ai", label: "AI" },
  { place: "settings", href: "/admin/settings", label: "Settings" },
];

/** The phone's bar: four places and More. */
export const PHONE_BAR: readonly AdminPlace[] = ["today", "people", "questions", "money"];

/** Every older admin URL, and the place it belongs to now. Longest prefix wins. */
const PLACE_OF: Array<[string, AdminPlace]> = [
  ["/admin/people", "people"],
  ["/admin/applications", "people"],
  ["/admin/money", "money"],
  ["/admin/cohorts", "classes"],
  ["/admin/workshops", "workshops"],
  ["/admin/private", "private"],
  ["/admin/schools", "schools"],
  ["/admin/bank", "questions"],
  ["/admin/questions", "questions"],
  ["/admin/curriculum", "questions"],
  ["/admin/pdf-pipeline", "questions"],
  ["/admin/claims", "claims"],
  ["/admin/scholarship", "claims"],
  ["/admin/crm", "leads"],
  ["/admin/messages", "leads"],
  ["/admin/leads", "leads"],
  ["/admin/emails", "emails"],
  ["/admin/ai", "ai"],
  ["/admin/settings", "settings"],
  ["/admin/jobs", "settings"],
  ["/admin/moderation", "settings"],
];

export function placeOf(pathname: string): AdminPlace {
  const hit = PLACE_OF.filter(([p]) => pathname === p || pathname.startsWith(p + "/")).sort(
    (a, b) => b[0].length - a[0].length
  )[0];
  return hit?.[1] ?? "today";
}

/** Page names deeper than a menu place. One or two words (founder, 2026-11-16). */
const TITLES: Array<[string, string]> = [
  ["/admin/bank/review", "Review"],
  ["/admin/bank/reports", "Reports"],
  ["/admin/bank/remixes", "Remixes"],
  ["/admin/questions", "Tools"],
  ["/admin/curriculum", "Curriculum"],
  ["/admin/pdf-pipeline", "Imports"],
  ["/admin/applications", "Applications"],
  ["/admin/jobs", "Jobs"],
  ["/admin/scholarship", "Claim"],
  ["/admin/crm", "Contact"],
  ["/admin/messages", "Conversation"],
  ["/admin/moderation", "Moderation"],
];

export function titleOf(pathname: string): string {
  const deep = TITLES.filter(([p]) => pathname === p || pathname.startsWith(p + "/")).sort(
    (a, b) => b[0].length - a[0].length
  )[0];
  if (deep) return deep[1];
  const place = placeOf(pathname);
  return ADMIN_MENU.find((m) => m.place === place)?.label ?? "Today";
}

/** One thing opened from a page: what it is, in the bar. */
const ONE: Array<[RegExp, string]> = [
  [/^\/admin\/people\/[^/]+$/, "Person"],
  [/^\/admin\/cohorts\/[^/]+$/, "Class"],
  [/^\/admin\/bank\/(?!review$|reports$|remixes$)[^/]+$/, "Question"],
  [/^\/admin\/applications\/[^/]+$/, "Application"],
  [/^\/admin\/curriculum\/[^/]+$/, "Lesson"],
];

/** Pages opened from another page that is not itself on the menu. */
const UNDER: Array<[RegExp, { label: string; href: string }]> = [
  [/^\/admin\/applications\/[^/]+$/, { label: "Applications", href: "/admin/applications" }],
  [
    /^\/admin\/questions\/inspect\/[^/]+$/,
    { label: "Inspector", href: "/admin/questions/inspect" },
  ],
  [/^\/admin\/questions\/preview\/rapid$/, { label: "Preview", href: "/admin/questions/preview" }],
  [/^\/admin\/questions\/rejected$/, { label: "Review", href: "/admin/questions/review" }],
  [/^\/admin\/curriculum\/[^/]+$/, { label: "Curriculum", href: "/admin/curriculum" }],
  [/^\/admin\/pdf-pipeline\/jobs\/[^/]+$/, { label: "Imports", href: "/admin/pdf-pipeline/jobs" }],
];

/** The way back from a page inside a place, and the page's own name; null on a place itself. */
export function wayBack(pathname: string): { label: string; href: string; name: string } | null {
  const place = ADMIN_MENU.find((m) => m.place === placeOf(pathname));
  if (!place || pathname === place.href) return null;
  const up = UNDER.find(([p]) => p.test(pathname))?.[1] ?? place;
  const name = ONE.find(([p]) => p.test(pathname))?.[1] ?? titleOf(pathname);
  return { label: up.label, href: up.href, name };
}

/** The older question-pipeline and operations tools, kept as they were (their own workbench look,
 *  inside a pane of glass) until each is rebuilt. */
// a lesson's own page is still one; the list of lessons is not
const OLD_TOOLS = ["/admin/questions", "/admin/curriculum/", "/admin/pdf-pipeline", "/admin/jobs"];

export function isOldTool(pathname: string): boolean {
  return OLD_TOOLS.some(
    (p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`)
  );
}
