// The parent portal's menu: which pages a family has, by the open child's plan. Pure.
import type { ChildView } from "@/lib/parent/view";

export type Page = "home" | "progress" | "guarantee" | "chat" | "schedule" | "account" | "day";

export const LABEL: Record<Page, string> = {
  home: "Home",
  progress: "Progress",
  guarantee: "Guarantee",
  chat: "Chat",
  schedule: "Schedule",
  account: "Account",
  day: "Day",
};

export const PAGES = Object.keys(LABEL) as Page[];

type Facts = Pick<
  ChildView,
  "guaranteed" | "promise" | "pro" | "private" | "tutor" | "notes" | "daily" | "upcoming" | "past"
> | null;

/** Whether this child is taught: a Cohort, a Private plan, or a tutor of their own. */
export const isTaught = (child: NonNullable<Facts>) =>
  child.guaranteed || child.private || !!child.tutor || child.notes.length > 0;

/** The rail (desktop): every page the family has. */
export function railOf(child: Facts): Page[] {
  if (!child) return ["home", "account"];
  const pages: Page[] = ["home", "progress"];
  // after a Cohort or Private plan too, while its claim is open or was sent
  if (child.guaranteed || child.promise || child.pro) pages.push("guarantee");
  // sessions and classes: every taught plan, and the ones with an outside tutor
  const has = child.upcoming.length > 0 || child.past.some((s) => s.own);
  if (child.guaranteed || child.private || has) pages.push("schedule");
  // every paying family writes to the team here and reads the answer; a taught one also has the tutor's
  // notes and the student's chat with their tutor
  if (child.daily || isTaught(child)) pages.push("chat");
  pages.push("account");
  return pages;
}

/** The phone's bar holds five at most: a taught family reaches the Guarantee from Progress. */
export function barOf(child: Facts): Page[] {
  const rail = railOf(child);
  return rail.length <= 5 ? rail : rail.filter((p) => p !== "guarantee");
}

/** Every page this family can open: the menu's, and the daily report (opened from Progress and
 *  from the daily email, never from the menu). */
export function pagesOf(child: Facts): Page[] {
  return child?.daily ? [...railOf(child), "day"] : railOf(child);
}

/** A page this family has, or Home. */
export function pageOf(asked: string | null, child: Facts): Page {
  return asked && (pagesOf(child) as string[]).includes(asked) ? (asked as Page) : "home";
}
