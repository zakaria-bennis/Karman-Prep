// A nervous finger taps twice. The first tap opens a window over the page, or closes one, and the second lands on
// whatever is now under the finger: on the veil, which closed the window again, or on the bar below, which went to
// another page (found 2027-01-01). Called as something opens or closes: the next tap at the same place is dropped.

/** A second tap this soon after the first is the same one. */
const SAME_MS = 450;
/** And this near to it, in CSS pixels. */
const NEAR = 40;

let drop: ((e: MouseEvent) => void) | null = null;
/** A press is where a field takes the keyboard, before its click: that of a second tap puts it nowhere. */
let press: ((e: MouseEvent) => void) | null = null;
let until = 0;
const stop = () => {
  if (drop) document.removeEventListener("click", drop, true);
  if (press) document.removeEventListener("mousedown", press, true);
  drop = press = null;
};

/** Drops the second of two taps whose first is being answered now. A press by key, or code, has no second. `still`:
 *  asked as the second comes, whether it is for what the first one was for after all. `heard`: told of one let through,
 *  which may have a second of its own. */
export function dropSecondTap(
  still?: (second: MouseEvent) => boolean,
  heard?: (second: MouseEvent) => void
) {
  const first = typeof window === "undefined" ? undefined : window.event;
  if (!(first instanceof MouseEvent) || first.type !== "click" || !first.detail) return;
  stop();
  until = Date.now() + SAME_MS;
  const isSecond = (e: MouseEvent) =>
    Date.now() < until &&
    e.detail > 0 &&
    Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) < NEAR &&
    !still?.(e);
  press = (e) => void (isSecond(e) && e.preventDefault());
  document.addEventListener("mousedown", press, true);
  drop = (e) => {
    const same = isSecond(e);
    stop();
    if (!same) return heard?.(e);
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // this tap itself has passed the document already, on its way down
  document.addEventListener("click", drop, true);
}

const CONTROL = 'button, a, summary, [role="button"]';
const controlAt = (e: MouseEvent) =>
  e.target instanceof Element ? e.target.closest<HTMLElement>(CONTROL) : null;
const nameOf = (el: Element | null) => el && (el.getAttribute("aria-label") ?? el.textContent);
const firstWord = (name: string | null) => name?.trim().split(/\s+/)[0];

/** The whole portal: a tap that takes its window or its page away has no second. "Not now" on a parent's question began
 *  the day's timed Challenge, which lay right under it, and "Skills" opened a skill nobody had chosen. A button that is
 *  drawn anew under the same name (the next month, the next question) is the same button, and hears every tap. */
export function watchTaps(): () => void {
  const tapped = (e: MouseEvent) => {
    const control = controlAt(e);
    // while a second is being waited for, this may be it
    if (!control || (drop && Date.now() < until)) return;
    const box = control.closest('[aria-modal="true"]');
    const name = nameOf(control);
    const folds = control.hasAttribute("aria-expanded");
    dropSecondTap((second) => {
      if (box && !box.isConnected) return false;
      // one step back was asked for: the next page has its own way back in the same place, and the browser takes a
      // moment to go, in which this one still stands
      if (name?.startsWith("Back")) return false;
      // what the first tap opened ("More" in the phone's bar, a fold), the second does not close again
      if (folds && control.isConnected) return false;
      // "Next" that has become "Done" under the finger is another button too
      if (control.isConnected) return firstWord(nameOf(control)) === firstWord(name);
      return nameOf(controlAt(second)) === name;
    }, tapped);
  };
  document.addEventListener("click", tapped, true);
  return () => {
    document.removeEventListener("click", tapped, true);
    stop();
  };
}
