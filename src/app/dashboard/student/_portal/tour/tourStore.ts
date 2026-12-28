// The first-run tour's memory (Tour.tsx): whether this browser has seen it, and the one switch that
// asks for it again (Settings, "Show me around").
import { useSyncExternalStore } from "react";
import { useQuizUp } from "../play/quizUp";
import { useTrialOffer } from "../trial/offerStore";

/** localStorage key: "1" once the student has finished, skipped or closed the tour. */
export const TOUR_KEY = "kp:tour-done";

/* where storage is blocked the tour is still shown only once for as long as the page is open */
let seenHere = false;
let asks = 0;
const heard = new Set<() => void>();

export function tourDone(): boolean {
  if (seenHere) return true;
  try {
    return localStorage.getItem(TOUR_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTourDone() {
  seenHere = true;
  try {
    localStorage.setItem(TOUR_KEY, "1");
  } catch {
    /* storage blocked: remembered for this page only */
  }
  heard.forEach((l) => l());
}

/** Shows the tour again, from its first stop, wherever the portal is open. */
export function restartTour() {
  seenHere = false;
  try {
    localStorage.removeItem(TOUR_KEY);
  } catch {
    /* storage blocked: nothing was kept */
  }
  asks += 1;
  heard.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  heard.add(l);
  return () => heard.delete(l);
};
const read = () => asks;
/** How many times the tour has been asked for again: a new number starts it. */
export const useTourAsks = () => useSyncExternalStore(subscribe, read, () => 0);

/** True while a message may open by itself: nothing of the tour has the screen, so the two are never up
 *  together (2026-12-25), and no quiz does (play/quizUp.ts). `tours`: this student gets the tour. Its last
 *  stop may open the trial offer, which is waited for too. */
export function useScreenClear(tours: boolean): boolean {
  const done = useSyncExternalStore(subscribe, tourDone, () => false);
  const offer = useTrialOffer();
  const quiz = useQuizUp();
  return !quiz && offer === null && (done || !tours);
}
