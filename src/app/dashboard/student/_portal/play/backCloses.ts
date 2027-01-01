// A quiz over the portal is a step of its own in the browser's history, at the same address (as what opens
// inside a page is: ../backSteps.ts). So Back, or a swipe on an iPhone, closes the quiz and leaves the student on
// the screen it was opened from. Forward afterwards lands on the same screen again: a closed quiz stays closed.
// One quiz is up at a time (quizUp.ts), so what is known here is known once for the page.
import { useEffect, useRef } from "react";

export const MARK = "kpPlay";
const marked = () => !!(window.history.state as Record<string, unknown> | null)?.[MARK];

/** The address of the quiz's step while the browser stands on it. Kept here too: a refresh of the page's data
 *  writes the step anew, without its mark. */
let here: string | null = null;
/** On the way back over the step of a quiz that was closed. */
let leaving = false;
/** What was pressed meanwhile. */
const next: (() => void)[] = [];
let up = 0;
/** The way back waits a moment: another quiz may open at once (or React may run an effect twice), and takes the
 *  step over; or the page may have moved on. */
let goingBack: ReturnType<typeof setTimeout> | undefined;
/** The quiz closes because the student goes on to something else. */
let goingOn = false;

function stand() {
  if (here !== window.location.href && !marked())
    // the router's own state goes along, so the app stays on this page when the step is reached
    window.history.pushState({ ...window.history.state, [MARK]: true }, "");
  here = window.location.href;
}

/** Goes back over the step without the page hearing of it. */
function stepOff() {
  const on = here === window.location.href;
  here = null;
  if (!on) return; // the page has moved on
  leaving = true;
  const off = (e?: PopStateEvent) => {
    e?.stopImmediatePropagation();
    clearTimeout(late);
    window.removeEventListener("popstate", off, true);
    leaving = false;
    if (up) stand(); // another quiz opened on the way
    for (const then of next.splice(0)) then();
  };
  window.addEventListener("popstate", off, true);
  // a browser that never went must not keep the next Back from being heard; a busy one takes seconds
  const late = setTimeout(off, 5000);
  window.history.back();
}

/** Whether the browser is on its way back over a step; `then` runs once it is there. An address written meanwhile is
 *  one the browser goes back from: the page pressed right after a box closed opened, and was gone again. */
export function steppingOff(then: () => void): boolean {
  if (leaving) next.push(then);
  return leaving;
}

/** The longest `afterTheWayBack` waits: a quiz opened right after this one keeps its step, and none is taken back. */
const WAIT_MS = 1200;
/** Runs `then` once the closing quiz's step has been taken back, at once when there is none. The router drops what it
 *  is reading when the browser moves meanwhile: the page asked for its new numbers as a quiz closed, got them, and
 *  went on showing the old ones until a refresh (found 2027-01-01). */
export function afterTheWayBack(then: () => void) {
  const since = Date.now();
  const look = () => {
    const still = up === 0 && goingBack === undefined && !leaving;
    if (still || Date.now() - since >= WAIT_MS) then();
    else setTimeout(look, 30);
  };
  look();
}

/** The student goes on to something else from here: the step is left to that, or stays behind as the same
 *  screen, and never pulls them back from where they went. */
export function leaveStepBehind() {
  goingOn = true;
}

/** While the quiz is up, Back calls `onBack`, which closes it, or answers "stay" when it asked first. */
export function useBackCloses(onBack: () => "stay" | void) {
  const act = useRef(onBack);
  useEffect(() => {
    act.current = onBack;
  });
  useEffect(() => {
    clearTimeout(goingBack);
    goingBack = undefined;
    goingOn = false;
    up += 1;
    if (!leaving) stand();
    const popped = (e: PopStateEvent) => {
      if (leaving || marked()) return;
      const same = here === null || here === window.location.href;
      here = null;
      // several steps back, to another page: the page follows it by itself
      if (!same) return;
      e.stopImmediatePropagation();
      if (act.current() === "stay") stand();
    };
    // ahead of the router and of the pages' own steps, for which nothing has changed
    window.addEventListener("popstate", popped, true);
    return () => {
      window.removeEventListener("popstate", popped, true);
      up -= 1;
      goingBack = setTimeout(() => {
        goingBack = undefined;
        if (goingOn) here = null;
        else if (here !== null) stepOff();
        goingOn = false;
      });
    };
  }, []);
}
