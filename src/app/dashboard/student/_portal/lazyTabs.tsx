"use client";
import dynamic from "next/dynamic";
import { preloadPlay } from "./play/usePlay";

// Speed (2026-11-23): the tabs a student opens less often load on their own, so the portal's
// first screen does not wait for them; preloadTabs fetches them in the background once it shows.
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

/** Fetches every tab's code, a skill's page, the offer and the quiz player when the browser is next idle. */
export function preloadTabs() {
  const run = () => {
    for (const load of [
      () => import("./Chat"),
      () => import("./Schedule"),
      () => import("./MistakeLog"),
      () => import("./Settings"),
      () => import("./Progress"),
      () => import("./Rewards"),
      () => import("./SkillPage"),
      () =>
        import("./trial/TrialOffer")
          .then(() => import("@/components/plans/plan-fonts"))
          .then((m) => m.fetchPlanFonts()),
    ])
      load().catch(() => {});
    preloadPlay();
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 2000 });
  else setTimeout(run, 500);
}
