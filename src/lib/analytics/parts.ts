// The short names daily totals are kept under. Server side: it holds the list of the site's addresses.
import { isUnknownAddress } from "@/lib/routes/known";
import { surfaceOf, under } from "./shared";

/** What part of a portal a page is, in words. Longest prefix first. A student's tabs have no address of
 *  their own, so the counter calls each /dashboard/student/<tab>. */
const PARTS: Array<[string, string]> = [
  ["/learn/time-trial", "Time trial"],
  ["/learn/daily-ten", "Daily 10"],
  ["/learn/daily", "Daily challenge"],
  ["/learn/diagnostic", "Level check"],
  ["/learn/exam", "Full exam"],
  ["/learn/test", "Full exam"],
  ["/learn/tests", "Full exam"],
  ["/learn/history", "Mistake Log"],
  ["/learn", "Practice"],
  ["/dashboard/student/homework", "Homework"],
  ["/dashboard/student/library", "Library"],
  ["/dashboard/student/schedule", "Schedule"],
  ["/dashboard/student/progress", "Progress"],
  ["/dashboard/student/mistakes", "Mistake Log"],
  ["/dashboard/student/rewards", "Rewards"],
  ["/dashboard/student/chat", "Chat"],
  ["/dashboard/student/settings", "Settings"],
  ["/dashboard/student/account", "Account and plan"],
  ["/dashboard/student", "Student portal"],
  ["/dashboard/parent", "Parent portal"],
  ["/billing", "Account and plan"],
  ["/tutor", "Tutor portal"],
  ["/school", "School portal"],
];

/** The short, fixed name a page is totaled under: a portal's part, or a public address the site has. */
export function partOf(path: string): string {
  if (surfaceOf(path) === "portal") return PARTS.find(([p]) => under(path, [p]))?.[1] ?? "Other";
  return path !== "/" && isUnknownAddress(path, []) ? "other" : path.slice(0, 80);
}
