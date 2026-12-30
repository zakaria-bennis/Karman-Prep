// The portal's menus: what each item is called, and which items each plan has on the phone's bar and
// on the desktop rail.
import type { StickerName } from "./stickers";

/** A page of the portal: one of the menu's pictures, or the student's own page behind the profile
 *  picture. */
export type Page = StickerName | "account";

export const LABEL: Record<Page, string> = {
  homework: "Homework",
  library: "Library",
  schedule: "Schedule",
  progress: "Progress",
  mistakes: "Mistake Log",
  rewards: "Rewards",
  chat: "Chat",
  settings: "Settings",
  more: "More",
  account: "Account",
};

/** On the phone's bar every name has a fifth of the width, so the one long name is said shorter
 *  there. The page and the desktop menu say it in full. */
export const ON_BAR: Partial<Record<StickerName, string>> = { mistakes: "Mistakes" };

/** The founder's menus. `bar` is the phone's five; `rail` is the desktop's, which has room for what the
 *  phone keeps under More. `home` is where that student lands. The Mistake Log sits right
 *  under Progress (founder, 2026-11-16); where a phone's five are already taken, it opens from a button
 *  beside Progress's name instead. */
export const PLANS = {
  practice: {
    label: "Free, Pro",
    name: "Pro",
    // on a phone the Library is the middle of the five, with Progress and the Mistake Log at its left
    // and Rewards and More at its right (founder, 2026-11-16)
    bar: ["progress", "mistakes", "library", "rewards", "more"],
    rail: ["library", "progress", "mistakes", "rewards"],
    home: "library",
  },
  cohort: {
    label: "Cohort",
    name: "Cohort",
    // Chat is the middle of the five (founder, 2026-11-16: the Class tab is gone; its class button
    // is on Homework and its workshops are in the Library)
    bar: ["homework", "library", "chat", "progress", "more"],
    home: "homework",
    rail: ["homework", "library", "chat", "progress", "mistakes", "rewards"],
  },
  private: {
    label: "Private",
    name: "Private",
    bar: ["homework", "library", "schedule", "progress", "more"],
    home: "homework",
    rail: ["homework", "library", "schedule", "chat", "progress", "mistakes", "rewards"],
  },
} as const satisfies Record<
  string,
  {
    label: string;
    name: string;
    bar: readonly StickerName[];
    rail: readonly StickerName[];
    home: StickerName;
  }
>;
export type Plan = keyof typeof PLANS;

/** A menu: the phone's five, the desktop's rail, and where the student lands. */
export interface Menu {
  bar: readonly StickerName[];
  rail: readonly StickerName[];
  home: StickerName;
  /** Homework holds the student's own study plan and is called Today. */
  today?: boolean;
}

/** A student on a tutor's roster, or in a school class without a study plan: this menu with Homework, so the work their
 *  teacher or tutor sets has a tab. On a phone Homework takes Rewards' place on the right and Rewards goes
 *  under More; the Library stays the middle of the five, with Progress and the Mistake Log at its
 *  left. On the desktop Homework comes first, as on the taught plans. */
export const GIVEN_WORK_MENU: Menu = {
  bar: ["progress", "mistakes", "library", "homework", "more"],
  rail: ["homework", "library", "progress", "mistakes", "rewards"],
  home: "library",
};

/** Pro and Free: the study plan's day is their home, laid out like a class's Homework and called Today
 *  (founder, 2026-12-22). On a phone Rewards goes under More. */
export const TODAY_MENU: Menu = {
  bar: ["homework", "library", "mistakes", "progress", "more"],
  rail: ["homework", "library", "progress", "mistakes", "rewards"],
  home: "homework",
  today: true,
};

/** A student on an outside tutor's code: Homework where the taught plans have it, first on both. On a phone
 *  Rewards goes under More, as on every other menu with Homework, and the Mistake Log keeps a place. */
const TUTOR_MENU: Menu = { ...TODAY_MENU, home: "library", today: false };
/** The same with something to do: Homework is where they land. */
const TUTOR_DUE_MENU: Menu = { ...TUTOR_MENU, home: "homework" };

/** What a page is called on this menu. */
export const labelOf = (page: Page, menu: Menu): string =>
  page === "homework" && menu.today ? "Today" : LABEL[page];

/** The menu a student sees: their plan's, or the one with Homework for a student a teacher or tutor sets
 *  work for. One an admin placed in a class has the class's menu, with its Homework and Chat; what each page
 *  opens still follows their own plan. One who only writes to a class's tutor (`chat`) has their own menu with
 *  Chat, under More on a phone. `outside`: an outside tutor's student (portal/data.ts), and whether anything
 *  is due. Everyone else keeps the menu as it is. */
export const menuOf = (
  plan: Plan,
  givenWork = false,
  today = false,
  inClass = false,
  chat = false,
  outside?: { due: boolean }
): Menu => {
  const menu = menuFor(plan, givenWork, today, inClass, outside);
  return chat && !menu.rail.includes("chat")
    ? { ...menu, rail: menu.rail.flatMap((p) => (p === "library" ? [p, "chat" as const] : [p])) }
    : menu;
};
const menuFor = (
  plan: Plan,
  givenWork: boolean,
  today: boolean,
  inClass: boolean,
  outside?: { due: boolean }
): Menu =>
  plan !== "practice"
    ? PLANS[plan]
    : inClass
      ? PLANS.cohort
      : givenWork && !today
        ? GIVEN_WORK_MENU
        : outside
          ? outside.due
            ? TUTOR_DUE_MENU
            : TUTOR_MENU
          : today
            ? TODAY_MENU
            : PLANS.practice;
