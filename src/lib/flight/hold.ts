/*
 * When a live picture (the landscape, the Library's sky) holds its last frame instead of drawing.
 *
 * - Zoomed: the visitor has pinched the page bigger. Safari then paints the page again at the larger
 *   size, and its graphics memory roughly doubles (measured in the iOS Simulator, 2026-12-04: 169 MB of
 *   layers unzoomed, 386 MB pinched in on the home page). If a live canvas also keeps drawing, and keeps
 *   growing its own pixel budget, a phone can run out: Safari turns the tab white and loads it again
 *   from the top (founder, 2026-12-04: "if you zoom in ... it just turns your screen white and then just
 *   kicks you out"). While zoomed, pictures keep their size and their last frame; they carry on when the
 *   page is back at its own size. Zooming itself is never blocked: it is an accessibility need.
 * - Behind: something lies in front of a landscape, so it holds its last frame rather than drawing where
 *   nobody can see it, and the graphics card draws one landscape at a time (speed pass, 2026-12-03: two
 *   at once held the picture under 50 frames a second, with stalls of 50 ms). Three layers:
 *     small  a small picture in a start page (the Daily 10's; engine `keep: false`). Never held.
 *     front  a quiz's world over the portal (engine `front`). Held while a small picture is up (the
 *            Daily 10's start draws its picture over the quiz world).
 *     page   the page's own landscape. Held while anything is in front of it: a small picture, a front
 *            world, or a full-screen cover (the Library's sky).
 */

/** The page's width, read once and again only when it may have changed: reading it every frame makes
 *  the browser work out the layout each time. */
let pageWidth = -1;

function width(): number {
  if (pageWidth < 0) {
    const fresh = () => (pageWidth = document.documentElement.clientWidth);
    addEventListener("resize", fresh, { passive: true });
    window.visualViewport?.addEventListener("resize", fresh, { passive: true });
    fresh();
  }
  return pageWidth;
}

/** True while the page is pinched bigger than its own size: what shows of it is narrower than the page.
 *  (Not the scale alone: Safari's Page Zoom, in the aA menu, also sets a scale, and lays the page out
 *  narrower to match, so nothing is pinched and nothing need hold.) */
export function zoomed(): boolean {
  if (typeof window === "undefined" || !window.visualViewport) return false;
  const shown = window.visualViewport.width;
  if (shown >= width() - 2) return false;
  /* it looks pinched: read the width again before saying so, since a scroll bar that came or went
     changes it without a resize */
  pageWidth = document.documentElement.clientWidth;
  return shown < pageWidth - 2;
}

/** Calls `fn` whenever the zoom changes (and so when it ends). Returns the way to stop. */
export function onZoom(fn: () => void, signal?: AbortSignal): () => void {
  const view = typeof window === "undefined" ? null : window.visualViewport;
  if (!view) return () => {};
  view.addEventListener("resize", fn, { passive: true, signal });
  return () => view.removeEventListener("resize", fn);
}

export type Layer = "small" | "front" | "page";

const smalls = new Set<object>();
const fronts = new Set<object>();
let covers = 0;
const uncovered = new Set<() => void>();
const put = new Set<() => void>();

/** Something in front has gone: everything behind looks again. */
function gone() {
  for (const fn of uncovered) fn();
}

/** `who` is up, drawn as `layer` (a page landscape needs no saying). Returns the way to say it has
 *  gone (once). */
export function show(who: object, layer: Layer): () => void {
  const list = layer === "small" ? smalls : layer === "front" ? fronts : null;
  if (!list) return () => {};
  list.add(who);
  for (const fn of put) fn();
  return () => {
    if (list.delete(who)) gone();
  };
}

/** True while something lies in front of a landscape drawn as `layer`. */
export function behind(layer: Layer): boolean {
  if (layer === "small") return false;
  if (smalls.size > 0) return true;
  return layer === "page" && (fronts.size > 0 || covers > 0);
}

/** A full-screen picture now lies over the landscape. Returns the way to say it has gone (once). */
export function cover(): () => void {
  covers++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    covers--;
    if (covers === 0) gone();
  };
}

/** Calls `fn` whenever something in front goes: a small picture, a front world or the last cover. */
export function onUncover(fn: () => void): () => void {
  uncovered.add(fn);
  return () => uncovered.delete(fn);
}

/** True while a quiz's world or a small picture is up over the portal. */
export function inFront(): boolean {
  return smalls.size > 0 || fronts.size > 0;
}

/** Calls `fn` whenever a small picture or a front world comes up. Returns the way to stop. */
export function onFront(fn: () => void): () => void {
  put.add(fn);
  return () => put.delete(fn);
}
