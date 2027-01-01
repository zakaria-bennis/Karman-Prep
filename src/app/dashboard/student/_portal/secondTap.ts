// A nervous finger taps twice. The first tap opens a window over the page, or closes one, and the second lands on
// whatever is now under the finger: on the veil, which closed the window again, or on the bar below, which went to
// another page (found 2027-01-01). Called as something opens or closes: the next tap at the same place is dropped.

/** A second tap this soon after the first is the same one. */
const SAME_MS = 450;
/** And this near to it, in CSS pixels. */
const NEAR = 40;

let drop: ((e: MouseEvent) => void) | null = null;
let until = 0;
const stop = () => {
  if (drop) document.removeEventListener("click", drop, true);
  drop = null;
};

/** Drops the second of two taps whose first is being answered now. A press by key, or code, has no second. `box`: only
 *  if that is gone by then. */
export function dropSecondTap(box?: Element) {
  const first = typeof window === "undefined" ? undefined : window.event;
  if (!(first instanceof MouseEvent) || first.type !== "click" || !first.detail) return;
  stop();
  until = Date.now() + SAME_MS;
  drop = (e) => {
    const near = Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) < NEAR;
    const same = Date.now() < until && e.detail > 0 && near && !box?.isConnected;
    stop();
    if (!same) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // this tap itself has passed the document already, on its way down
  document.addEventListener("click", drop, true);
}

/** Every window over the page: a tap in it that takes it away has no second ("Not now" on a parent's question began the
 *  day's timed Challenge, which lay right under it). */
export function watchBoxes(): () => void {
  const tapped = (e: MouseEvent) => {
    const box = e.target instanceof Element && e.target.closest('[aria-modal="true"]');
    // while one is being waited for, this may be it
    if (box && !(drop && Date.now() < until)) dropSecondTap(box);
  };
  document.addEventListener("click", tapped, true);
  return () => {
    document.removeEventListener("click", tapped, true);
    stop();
  };
}
