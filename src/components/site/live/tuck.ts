// On a phone the light and dark button slides away to the right while the page is moving and comes back when it has
// come to rest (founder, 2026-12-30), so it never covers what is being read on the way. This only says whether the page
// is moving (data-scrolling); film.css does the slide, on phones only. Nothing is written while it stays the same.
// It also stays away where it would come to rest on something to press: on a 320 pixel phone it lay on the end of a
// button, and a tap there changed the light instead.

/** How long the page must have been still. Longer than the gaps between two flicks of a thumb, or the last slow
 *  pixels of Safari's own glide, so the button does not flicker in and out. */
export const REST_MS = 320;

const PRESSED = "a[href], button, input, select, textarea, summary";

/** On one of the narrowest phones, something to press lies under the middle of the light and dark button. Measured by
 *  the button's own place, not by where the slide has it now. */
function covers(ks: HTMLElement): boolean {
  const button = ks.querySelector<HTMLElement>(".theme");
  if (!button || innerWidth >= 375 || !document.elementsFromPoint) return false;
  const { right, bottom } = getComputedStyle(button);
  const x = innerWidth - (parseFloat(right) || 0) - button.offsetWidth / 2;
  const y = innerHeight - (parseFloat(bottom) || 0) - button.offsetHeight / 2;
  return document
    .elementsFromPoint(x, y)
    .some((el) => !button.contains(el) && el.closest(PRESSED) && !el.closest(".theme, .kc"));
}

export function tuckWhileScrolling(ks: HTMLElement, signal: AbortSignal) {
  let rest: ReturnType<typeof setTimeout> | undefined;
  let from = scrollY;
  const settle = () => {
    rest = undefined;
    from = scrollY;
    ks.toggleAttribute("data-scrolling", !signal.aborted && covers(ks));
  };
  settle();
  addEventListener(
    "scroll",
    () => {
      // a nudge of a few pixels, such as Safari's bars changing size, is not reading on
      if (rest === undefined && Math.abs(scrollY - from) < 4) return;
      if (rest === undefined) ks.setAttribute("data-scrolling", "");
      clearTimeout(rest);
      rest = setTimeout(settle, REST_MS);
    },
    { passive: true, signal }
  );
  addEventListener("resize", () => rest === undefined && settle(), { passive: true, signal });
  signal.addEventListener("abort", () => {
    clearTimeout(rest);
    settle();
  });
}
