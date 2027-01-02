/*
 * Less motion: the device asks for it, or the person pressed "Reduce motion" (in the portal's Settings, or at the foot
 * of a website page; one choice, kept on this device). Everything that moves then goes at once to the resting position
 * chosen for it, and nothing stops half way: a drawing is finished, a number is at its value, a loop is back where it
 * starts, Karman's eyes are open.
 *   - CSS: STILL_ATTR on the root element ends every animation (app/still.css).
 *   - The browser's own animations and GSAP's: `settle` below ends them.
 *   - Anything drawn frame by frame: `onStill`, or `useStill` in a component, which draws its last picture.
 */

/** localStorage key: "still" while less motion is chosen ("off" is how the website wrote it until 2027). */
export const MOTION_KEY = "karman-motion";
/** Fired on window when the answer changes here, on the device or in another tab, with `detail` "still" or "move". */
export const MOTION_EVENT = "karman-motion-change";
/** The same news on document, for the landscape and the page over it: `detail` true while still. */
const LANDSCAPE_EVENT = "karman:motion";
const DEVICE = "(prefers-reduced-motion: reduce)";

/** What was chosen on this page, where the browser will not keep it (storage blocked). */
let unkept: boolean | null = null;

export function stillChosen(): boolean {
  if (unkept !== null) return unkept;
  try {
    const kept = localStorage.getItem(MOTION_KEY);
    return kept === "still" || kept === "off";
  } catch {
    return false;
  }
}

/** Root attribute while "Reduce motion" is on. */
export const STILL_ATTR = "data-kp-still";

/** Saves the Reduce motion choice, marks the root, and tells everything that moves. */
export function setStillChosen(still: boolean): void {
  try {
    if (still) localStorage.setItem(MOTION_KEY, "still");
    else localStorage.removeItem(MOTION_KEY);
    unkept = null;
  } catch {
    unkept = still;
  }
  announce();
}

export function prefersStill(): boolean {
  return stillChosen() || deviceStill();
}

/** The device's own setting, now. */
export const deviceStill = () => typeof matchMedia === "function" && matchMedia(DEVICE).matches;

/** How a page or a list goes to a place in itself: it glides there, or is there at once. */
export const glide = (): ScrollBehavior => (prefersStill() ? "auto" : "smooth");

/** Calls `fn` at the moment stillness is asked for, to go to its resting position. Returns the way to stop listening. */
export function onStill(fn: () => void): () => void {
  const told = () => {
    if (prefersStill()) fn();
  };
  window.addEventListener(MOTION_EVENT, told);
  return () => window.removeEventListener(MOTION_EVENT, told);
}

function announce() {
  document.documentElement.toggleAttribute(STILL_ATTR, stillChosen());
  if (!prefersStill()) restart();
  else {
    settle();
    // GSAP's are ended before the news: a component that hears it drops its own, which would leave them half way.
    // Only where GSAP is already on the page, which it says itself.
    if ("gsapVersions" in window)
      return void settleGsap()
        .catch(() => {})
        .then(tell);
  }
  tell();
}

function tell() {
  const still = prefersStill();
  window.dispatchEvent(new CustomEvent(MOTION_EVENT, { detail: still ? "still" : "move" }));
  document.dispatchEvent(new CustomEvent(LANDSCAPE_EVENT, { detail: still }));
}

/** With motion back, the style sheets' loops start from their beginning, not from wherever the clock has got to. */
function restart() {
  for (const a of document.getAnimations?.() ?? [])
    if ("animationName" in a && a.effect?.getComputedTiming().endTime === Infinity)
      a.currentTime = 0;
}

/** Ends what scripts set moving: a movement with an end goes to it, and one without goes back to where it began. */
function settle() {
  for (const a of document.getAnimations?.() ?? []) {
    // the style sheets' own are ended by app/still.css, all but a change already on its way
    if ("animationName" in a) continue;
    if (a.effect?.getComputedTiming().endTime === Infinity) a.cancel();
    else if (a.playState === "running") a.finish();
  }
}

async function settleGsap() {
  const { gsap } = await import("gsap");
  if (!prefersStill()) return;
  for (const move of gsap.globalTimeline.getChildren(false)) {
    // a wait with nothing to move is part of a sequence, and keeps its time
    if (move.paused() || !move.totalDuration()) continue;
    if (move.repeat() < 0) move.totalProgress(0).kill();
    else move.totalProgress(1);
  }
}

if (typeof window !== "undefined") {
  // the device's setting can change, and so can the choice in another tab, while a page is open
  if (typeof matchMedia === "function") matchMedia(DEVICE).addEventListener?.("change", announce);
  window.addEventListener("storage", (e) => {
    if (e.key === MOTION_KEY || e.key === null) announce();
  });
}

/** The same test as an inline boot script expression (no imports there). */
export const PREFERS_STILL_JS = `(function(){try{if(/^(still|off)$/.test(localStorage.getItem("${MOTION_KEY}")))return true}catch(e){}return matchMedia("${DEVICE}").matches})()`;
