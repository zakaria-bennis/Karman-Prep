// On a phone the light and dark button slides away to the right while the page is moving and comes back when it has
// come to rest (founder, 2026-12-30), so it never covers what is being read on the way. This only says whether the page
// is moving (data-scrolling); film.css does the slide, on phones only. Nothing is written while it stays the same.

/** How long the page must have been still. Longer than the gaps between two flicks of a thumb, or the last slow
 *  pixels of Safari's own glide, so the button does not flicker in and out. */
export const REST_MS = 320;

export function tuckWhileScrolling(ks: HTMLElement, signal: AbortSignal) {
  let rest: ReturnType<typeof setTimeout> | undefined;
  let from = scrollY;
  const settle = () => {
    rest = undefined;
    from = scrollY;
    ks.removeAttribute("data-scrolling");
  };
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
  signal.addEventListener("abort", () => {
    clearTimeout(rest);
    settle();
  });
}
