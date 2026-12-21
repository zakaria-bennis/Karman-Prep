// The first-run tour's stops and their words (Tour.tsx), in one place. Each stop points at a real
// thing on the screen: an item of the portal's menu (StudentNav.tsx), found by the name it is read
// out with. The last stop offers the free trial of Pro, and only a Free student gets it. Every
// number is from offer.ts.
import { PRO_PLAN, PRO_TRIAL } from "@/lib/marketing/offer";
import { LABEL, type Page } from "../plans";

export type StopId = "library" | "progress" | "mistakes" | "rewards" | "trial";

export interface Stop {
  id: StopId;
  /** One or two words. */
  title: string;
  /** One short sentence: what the student gets. */
  say: string;
  /** What the spotlight rests on; null for a stop that points at nothing (the trial). */
  target: string | null;
  /** When the target is not on the screen: say it from the middle, or leave the stop out. */
  missing: "center" | "skip";
}

/** A menu item in view, on the desktop rail or the phone's bar (the ones the bar has turned away
 *  carry data-out). */
export const menuItem = (page: Page) =>
  `nav[aria-label="Portal"] li[data-item]:not([data-out]) > button[aria-label="${LABEL[page]}"]`;

const TOUR: readonly Stop[] = [
  {
    id: "library",
    title: LABEL.library,
    say: "Practice every SAT skill here, then take a full-length exam when you're ready.",
    target: menuItem("library"),
    missing: "center",
  },
  {
    id: "progress",
    title: LABEL.progress,
    say: "Watch each skill get stronger, one day at a time.",
    target: menuItem("progress"),
    missing: "center",
  },
  {
    id: "mistakes",
    title: LABEL.mistakes,
    say: "Every question you miss is saved here, so you can redo it until it sticks.",
    target: menuItem("mistakes"),
    missing: "skip",
  },
  {
    id: "rewards",
    title: LABEL.rewards,
    say: "Earn coins every time you practice, then dress up your character.",
    target: menuItem("rewards"),
    missing: "skip",
  },
];

const TRIAL: Stop = {
  id: "trial",
  title: "Free trial",
  say: `Try everything in ${PRO_PLAN.name} free for ${PRO_TRIAL.days} days: the hardest questions, more full-length exams and your predicted score.`,
  target: null,
  missing: "center",
};

/** The words on the tour's buttons. */
export const WORDS = {
  next: "Next",
  skip: "Skip",
  done: "Done",
  trial: "Start my free trial",
  notNow: "Not now",
} as const;

/** The tour's stops in order: five at most, the trial last and only for a Free student. */
export function stopsFor(showTrial: boolean): Stop[] {
  return showTrial ? [...TOUR, TRIAL] : [...TOUR];
}
