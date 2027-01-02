// A quiz over the portal is a step of its own in the browser's history, at the same address (as what opens
// inside a page is: ../backSteps.ts). So Back, or a swipe on an iPhone, closes the quiz and leaves the student on
// the screen it was opened from. Forward afterwards lands on the same screen again: a closed quiz stays closed.
// One quiz is up at a time (quizUp.ts); the offer, a mistake's preview and the phone's second menu do the same, and can
// lie over one. They share the one step, so what is known here is known once for the page.
import { useEffect, useRef } from "react";
import { onTheWayOut } from "@/lib/student/moving";

export const MARK = "kpPlay";
const marked = () => !!(window.history.state as Record<string, unknown> | null)?.[MARK];

/** The address of the quiz's step while the browser stands on it. Kept here too: a refresh of the page's data
 *  writes the step anew, without its mark. */
let here: string | null = null;
/** On the way back over the step of a quiz that was closed. */
let leaving = false;
/** What was pressed meanwhile. */
const next: (() => void)[] = [];
/** What is up, the one on top last: Back closes that one alone. */
const stack: object[] = [];
/** The way back waits a moment: another quiz may open at once (or React may run an effect twice), and takes the
 *  step over; or the page may have moved on. */
let goingBack: ReturnType<typeof setTimeout> | undefined;
/** The quiz closes because the student goes on to something else. */
let goingOn = false;

function stand() {
  if (here !== window.location.href && !marked()) {
    // the page under it stays where it is scrolled to now: on the way back a browser puts it where it was then
    window.history.scrollRestoration = "manual";
    // the router's own state goes along, so the app stays on this page when the step is reached
    window.history.pushState({ ...window.history.state, [MARK]: true }, "");
  }
  here = window.location.href;
}

/** Back on the page's own step: a refresh there finds its place again. */
const scrolls = () => void (window.history.scrollRestoration = "auto");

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
    scrolls();
    if (stack.length) stand(); // another quiz opened on the way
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
    const still = stack.length === 0 && goingBack === undefined && !leaving;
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

/** While it is up (a quiz, or a window that opened over the page), Back calls `onBack`, which closes it, or answers
 *  "stay" when it asked first. */
export function useBackCloses(onBack: () => "stay" | void) {
  const act = useRef(onBack);
  useEffect(() => {
    act.current = onBack;
  });
  useEffect(() => {
    clearTimeout(goingBack);
    goingBack = undefined;
    goingOn = false;
    const me = {};
    stack.push(me);
    if (!leaving) stand();
    const popped = (e: PopStateEvent) => {
      if (leaving || marked() || stack.at(-1) !== me) return;
      const same = here === null || here === window.location.href;
      here = null;
      // several steps back, to another page: the page follows it by itself
      if (!same) return;
      e.stopImmediatePropagation();
      scrolls();
      // what it lay over is still up, and needs a step of its own
      if (act.current() === "stay" || stack.some((x) => x !== me)) stand();
    };
    // ahead of the router and of the pages' own steps, for which nothing has changed
    window.addEventListener("popstate", popped, true);
    return () => {
      window.removeEventListener("popstate", popped, true);
      stack.splice(stack.indexOf(me), 1);
      if (stack.length) return; // the step serves what is still up
      goingBack = setTimeout(() => {
        goingBack = undefined;
        // on the way to another page the step stays behind too: a browser tells the router of the way back before
        // it tells `off`, and the router then drops that move (seen in Chromium, 2027-01-01)
        if (goingOn || onTheWayOut()) here = null;
        else if (here !== null) stepOff();
        goingOn = false;
      });
    };
  }, []);
}

/** The same, for a window drawn only while it is open: put inside it. */
export function BackCloses({ onBack }: { onBack: () => void }) {
  useBackCloses(onBack);
  return null;
}
