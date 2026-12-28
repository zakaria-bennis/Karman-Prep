// Whether a quiz has the screen, or is about to take it back after a reload. No message ever covers a question
// (the free day, the streak saver, the day's challenge, the tour, a welcome): each asks here, waits, and comes up on
// the portal's page once the quiz has closed. Until 2026-12-28 "Your streak is safe" opened over a quiz that a
// reload had brought back, because Today only knew of the quizzes it had started itself.
import { useSyncExternalStore } from "react";
import { usePortalData } from "../portalData";
import { onLooked, willReopen } from "./resumeLook";

/** The one layer open on the page, whichever player opened it: the portal's reopen after a reload
 *  (ResumePlay) and a page's own Start are two players, and a tap on the page while a reopened quiz
 *  is still loading would otherwise open a second one sharing the tab's one kept activity. */
let holder: object | null = null;
const heard = new Set<() => void>();
const hold = (who: object | null) => {
  holder = who;
  heard.forEach((l) => l());
};

/** Takes the screen for a quiz; false when another has it. */
export function takeScreen(who: object): boolean {
  if (holder) return false;
  hold(who);
  return true;
}
export function leaveScreen(who: object) {
  if (holder === who) hold(null);
}

/** Whether a quiz is on the screen now, for something that asks once. */
export const quizIsUp = () => holder !== null;

const subscribe = (l: () => void) => {
  heard.add(l);
  const quiet = onLooked(l);
  return () => {
    heard.delete(l);
    quiet();
  };
};

/** `early`: what is said until the page is live and this can be known. A message that opens by itself is told yes,
 *  so it waits that moment. */
export function useQuizUp(early = true): boolean {
  const viewer = usePortalData()?.viewer;
  return useSyncExternalStore(
    subscribe,
    () => holder !== null || (!!viewer && willReopen()),
    () => early
  );
}
