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
  "guaranteed" | "private" | "hours" | "tutor" | "notes" | "daily"
> | null;

/** The rail (desktop): every page the family has. */
export function railOf(child: Facts): Page[] {
  if (!child) return ["home", "account"];
  const pages: Page[] = ["home", "progress"];
  if (child.guaranteed) pages.push("guarantee");
  // the tutor chat, the tutor's notes and the family's own messages: every taught plan, and any
  // student with a tutor or a note
  if (child.guaranteed || child.tutor || child.notes.length) pages.push("chat");
  if (child.private || child.hours !== null) pages.push("schedule");
  pages.push("account");
  return pages;
}

/** The phone's bar holds five at most: Private families reach the Guarantee from Home. */
export function barOf(child: Facts): Page[] {
  const rail = railOf(child);
  return rail.length <= 5 ? rail : rail.filter((p) => p !== "guarantee");
}

/** Every page this family can open: the menu's, and the daily report (opened from Home and from
 *  the daily email, never from the menu). */
export function pagesOf(child: Facts): Page[] {
  return child?.daily ? [...railOf(child), "day"] : railOf(child);
}

/** A page this family has, or Home. */
export function pageOf(asked: string | null, child: Facts): Page {
  return asked && (pagesOf(child) as string[]).includes(asked) ? (asked as Page) : "home";
}
