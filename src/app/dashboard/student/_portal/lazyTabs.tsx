"use client";
import dynamic from "next/dynamic";
import { LABEL, type Page } from "./plans";
import { preloadPlay } from "./play/usePlay";
import { barely } from "./slowLine";

// Speed (2026-11-23): the tabs a student opens less often load on their own, so the portal's
// first screen does not wait for them; preloadTabs fetches them in the background, one by one, once it shows.
// Each import() is written inside its dynamic() call: only then can Next match the call to its module
// and put the tab's own stylesheet in the server's page (Next's lazy-loading guide). Passed in as a
// variable, a tab the server drew (Rewards, Settings) showed unstyled until its script arrived.
// scripts/build/check-lazy-css.mjs checks the built manifest for it.
export const Chat = dynamic(() => import("./Chat"));
export const Schedule = dynamic(() => import("./Schedule"));
export const MistakeLog = dynamic(() => import("./MistakeLog"));
export const Settings = dynamic(() => import("./Settings"));
export const Progress = dynamic(() => import("./Progress"));
export const Rewards = dynamic(() => import("./Rewards"));
// a skill's page brings its lesson, every lesson figure and the math typesetter
export const SkillPage = dynamic(() => import("./SkillPage"));
// what opens over the portal now and then
export const TrialOffer = dynamic(() => import("./trial/TrialOffer"));
export const WorkshopsSheet = dynamic(() => import("./trial/WorkshopsSheet"));
export const Welcome = dynamic(() => import("./Welcome"));
export const Entry = dynamic(() => import("./Entry"));
export const ParentAsk = dynamic(() => import("./ParentAsk"));

/** A tab's own code, by its place in the menu. Homework and the Library are in the portal's first code. */
const TABS: Partial<Record<Page, () => Promise<unknown>>> = {
  progress: () => import("./Progress"),
  mistakes: () => import("./MistakeLog"),
  rewards: () => import("./Rewards"),
  account: () => import("./Settings"),
  chat: () => import("./Chat"),
  schedule: () => import("./Schedule"),
};

/** The browser's next quiet moment, and a breath between two of them for a tap to come through. */
const BREATH_MS = 250;
const quiet = (run: () => void) =>
  setTimeout(
    () =>
      typeof requestIdleCallback === "function"
        ? requestIdleCallback(run, { timeout: 2000 })
        : run(),
    BREATH_MS
  );

/** Fetches the quiz player, a skill's page, every tab and the offer, one after another, each when the browser is idle:
 *  all at once they filled a phone's line for seven to ten seconds, and the first tap and the tour waited for them
 *  (2026-12-31). A tab whose button a finger or a pointer lands on is fetched at once. Returns the way to stop. */
export function preloadTabs(): () => void {
  let over = false;
  const steps: (() => Promise<unknown> | void)[] = [
    preloadPlay,
    () => import("./SkillPage"),
    ...Object.values(TABS),
    () =>
      import("./trial/TrialOffer")
        .then(() => import("@/components/plans/plan-fonts"))
        .then((m) => m.fetchPlanFonts()),
  ];
  const next = (i: number) => {
    if (over || i >= steps.length) return;
    quiet(() => {
      if (over) return;
      // one that fails is fetched again when it is opened
      const on = () => next(i + 1);
      Promise.resolve(steps[i]()).then(on, on);
    });
  };
  const near = (e: Event) => {
    const button = (e.target as Element | null)?.closest?.('nav[aria-label="Portal"] button');
    const name = button?.getAttribute("aria-label");
    const page = (Object.keys(TABS) as Page[]).find((p) => LABEL[p] === name);
    if (page) TABS[page]?.().catch(() => {});
  };
  document.addEventListener("pointerover", near, { passive: true });
  document.addEventListener("pointerdown", near, { passive: true });
  if (!barely()) next(0);
  return () => {
    over = true;
    document.removeEventListener("pointerover", near);
    document.removeEventListener("pointerdown", near);
  };
}
