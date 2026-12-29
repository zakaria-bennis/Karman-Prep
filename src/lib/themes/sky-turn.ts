// The light and dark switch works at the speed of a button (founder, 2026-12-28): the page takes its new colors in the
// same frame as the press, and what is behind it (the valley, a portal's place) turns to the new light in the time the
// sun takes to become the moon. Most of that turn is in its first frames, so words are never left on the old light.

/** Milliseconds the scene behind a page takes to turn (sunMoonSwitch.module.css: the button takes about as long). */
export const SKY_TURN = 280;
/** The first picture after a press already shows a change. */
const HEAD_START = 16;

/** Ends the color fades a new light has just started. Links and buttons ease their colors for a pointer over them; at
 *  the switch that ease left their words, for a moment, the same color as the sky. Call it right after the change:
 *  it acts just before the next picture, so everything that answers the change is styled once, together. */
export function settleColors() {
  requestAnimationFrame(() => {
    for (const a of document.getAnimations?.() ?? [])
      if (/color|shadow|fill|stroke/.test((a as CSSTransition).transitionProperty ?? ""))
        a.finish();
  });
}

/** Fetches the picture of the other light before the switch is pressed, where a picture is all there is behind the
 *  page: a press never waits for it. */
export function loadAhead(url: string) {
  const picture = new Image();
  picture.fetchPriority = "low";
  picture.src = url;
}

/** How far the light has turned, 0 to 1, this many milliseconds after it began. */
export function skyTurn(ms: number): number {
  const t = Math.min(1, Math.max(0, (ms + HEAD_START) / SKY_TURN));
  return 1 - (1 - t) ** 3;
}
