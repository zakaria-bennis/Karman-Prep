// The first-run tour's memory (Tour.tsx): whether this student has seen it, on their account (prefs.tourDone) and in
// this browser, and the one switch that asks for it again (Settings, "Show me around"). And a new Private or Cohort
// student's first visit, which is the welcome and the placement exam: what else opens by itself waits for the next
// one (founder, 2026-12-30).
import { useSyncExternalStore } from "react";
import { ownKey } from "../browserKeys";
import { useQuizUp } from "../play/quizUp";
import { useTrialOffer } from "../trial/offerStore";

/** localStorage key: "1" once the student has finished, skipped or closed the tour. */
export const TOUR_KEY = "kp:tour-done";

/* where storage is blocked the tour is still shown only once for as long as the page is open */
let seenHere = false;
/* the account says it was seen, on this device or another, and nobody has asked for it again since */
let seenElsewhere = false;
let asks = 0;
const heard = new Set<() => void>();

export function tourDone(): boolean {
  if (seenHere || seenElsewhere) return true;
  try {
    return localStorage.getItem(ownKey(TOUR_KEY)) === "1";
  } catch {
    return false;
  }
}

export function markTourDone() {
  seenHere = true;
  try {
    localStorage.setItem(ownKey(TOUR_KEY), "1");
  } catch {
    /* storage blocked: remembered for this page only */
  }
  heard.forEach((l) => l());
}

/** What the account remembers, once the portal knows it. True when this browser saw the tour and the account has not
 *  heard: it is kept there then. */
export function tourKept(account: boolean): boolean {
  if (!account) return tourDone();
  if (!seenElsewhere) {
    seenElsewhere = true;
    heard.forEach((l) => l());
  }
  return false;
}

/** sessionStorage key: the day of a new student's first visit. */
const FIRST_KEY = "kp:first-visit";
/* the same, for a browser that keeps nothing */
let first = "";
const dayHere = () => new Date().toDateString();

/** This visit is the welcome and the placement exam. */
export function startFirstVisit() {
  first = dayHere();
  try {
    sessionStorage.setItem(FIRST_KEY, first);
  } catch {
    /* storage blocked: remembered for this page only */
  }
  heard.forEach((l) => l());
}

/** True until the student comes back: in a new tab, or on another day. */
function firstVisit(): boolean {
  if (first) return first === dayHere();
  try {
    return sessionStorage.getItem(FIRST_KEY) === dayHere();
  } catch {
    return false;
  }
}
export const useFirstVisit = () => useSyncExternalStore(subscribe, firstVisit, () => false);

/** Shows the tour again, from its first stop, wherever the portal is open. */
export function restartTour() {
  seenHere = false;
  seenElsewhere = false;
  first = "";
  try {
    sessionStorage.removeItem(FIRST_KEY);
  } catch {
    /* storage blocked: nothing was kept */
  }
  try {
    localStorage.removeItem(ownKey(TOUR_KEY));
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
 *  together (2026-12-25), no quiz does (play/quizUp.ts), and it is not a new student's first visit. `tours`: this student gets the tour. Its last
 *  stop may open the trial offer, which is waited for too. */
export function useScreenClear(tours: boolean): boolean {
  const done = useSyncExternalStore(subscribe, tourDone, () => false);
  const offer = useTrialOffer();
  const quiz = useQuizUp();
  const first = useFirstVisit();
  return !quiz && !first && offer === null && (done || !tours);
}
