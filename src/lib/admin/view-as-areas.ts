// Where the server draws the admin's "view as" notice itself, in the area's own layout
// (components/admin/ViewAsBanner.tsx): the portals an admin views the site in. There its Exit works
// before the page's scripts have started (a press was lost once, 2026-12-07; e2e/impersonation.spec.ts).
// Everywhere else, the public pages above all, the notice is asked for in the browser once someone is
// signed in (ViewAsBannerLater.tsx), so those pages stay the same for every visitor and can be built once.
// view-as-areas.test.ts checks that each layout listed here draws the notice.

/** Each area's first address and the layout that draws the notice there. */
export const VIEW_AS_SERVER_AREAS = [
  { prefix: "/admin", layout: "src/app/admin/layout.tsx" },
  { prefix: "/dashboard/student", layout: "src/app/dashboard/student/layout.tsx" },
  { prefix: "/dashboard/parent", layout: "src/app/dashboard/parent/layout.tsx" },
  { prefix: "/learn", layout: "src/app/learn/layout.tsx" },
  { prefix: "/tutor", layout: "src/app/tutor/layout.tsx" },
  { prefix: "/school", layout: "src/app/school/(portal)/layout.tsx" },
] as const;

/** School pages outside its framed layout (the class board and the printed report). */
const SCHOOL_UNFRAMED = ["/school/board", "/school/report"];

const under = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Does the server draw the notice on this page? */
export function serverDrawsViewAs(pathname: string): boolean {
  if (SCHOOL_UNFRAMED.some((p) => under(pathname, p))) return false;
  return VIEW_AS_SERVER_AREAS.some((a) => under(pathname, a.prefix));
}
