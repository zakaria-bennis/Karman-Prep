// Whether a quiz has the screen, or is about to take it back after a reload. No message ever covers a question
// (the free day, the streak saver, the day's challenge, the tour, a welcome): each asks here, waits, and comes up on
// the portal's page once the quiz has closed. Until 2026-12-28 "Your streak is safe" opened over a quiz that a
// reload had brought back, because Today only knew of the quizzes it had started itself.
import { useEffect, useState, useSyncExternalStore } from "react";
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

/** From this long before a class or session until as long after it, which can run over, nothing opens by itself. */
const AROUND_CLASS_MS = 15 * 60_000;
/** Whether the student came for a class or session that is on or about to begin: four boxes stood before Join for
 *  someone who was late (found 2027-01-01). Asked as the page opens, so a box already being read is not taken away; once
 *  it is over they come. */
function useClassOn(): boolean {
  const classes = usePortalData()?.homework?.classes;
  const [until, setUntil] = useState(() => {
    const now = Date.now();
    return Math.max(
      0,
      ...(classes ?? []).flatMap(({ at, ends }) =>
        ends && now >= at - AROUND_CLASS_MS && now < ends + AROUND_CLASS_MS
          ? [ends + AROUND_CLASS_MS]
          : []
      )
    );
  });
  useEffect(() => {
    if (!until) return;
    const timer = window.setTimeout(() => setUntil(0), until - Date.now());
    return () => window.clearTimeout(timer);
  }, [until]);
  return until > 0;
}

/** `early`: what is said until the page is live and this can be known. A message that opens by itself is told yes,
 *  so it waits that moment. */
export function useQuizUp(early = true): boolean {
  const viewer = usePortalData()?.viewer;
  const classOn = useClassOn();
  const quiz = useSyncExternalStore(
    subscribe,
    () => holder !== null || (!!viewer && willReopen()),
    () => early
  );
  return quiz || classOn;
}
