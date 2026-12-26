/*
 * When a moving picture (the portals' landscape, the site's filmed descent, a start page's window, the
 * Library's sky) holds still.
 *
 * - Zoomed: the visitor has pinched the page bigger. Safari then paints the page again at the larger
 *   size, and its graphics memory roughly doubles (measured in the iOS Simulator, 2026-12-04: 169 MB of
 *   layers unzoomed, 386 MB pinched in on the home page). If a picture also keeps moving, Safari re-tiles
 *   it at that size, and a phone can run out: Safari turns the tab white and loads it again from the top
 *   (founder, 2026-12-04: "if you zoom in ... it just turns your screen white and then just kicks you
 *   out"). While zoomed, pictures keep their size and stop moving; they carry on when the page is back at
 *   its own size. Zooming itself is never blocked: it is an accessibility need.
 * - Behind: something lies in front of a picture, so it stops moving where nobody can see it, and the
 *   graphics card composites one moving picture at a time. Four layers:
 *     small  a small picture in a start page (the Daily 10's and Endless's window). Never held.
 *     front  the landscape in a quiz, over the portal (places/stage.ts). Held while a small picture is up.
 *     cover  a full-screen picture over the page's own (the Library's sky). Held while a quiz is over it.
 *     page   the page's own stage. Held while anything is in front of it: a small picture, a front
 *            stage, or a full-screen cover (the Library's sky).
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

export type Layer = "small" | "front" | "cover" | "page";

const smalls = new Set<object>();
const fronts = new Set<object>();
let covers = 0;
const listeners = new Set<() => void>();

const making = new Set<object>();
const waiting = new Set<() => void>();
function lookAgain() {
  const all = [...waiting];
  waiting.clear();
  for (const go of all) go();
}

/** Something in front came or went: everything behind looks again. */
function changed() {
  for (const fn of listeners) fn();
  lookAgain();
}

/** A scene that fills the screen is being made: what nobody sees yet waits for it (whenMade), so the two do not hold
 *  each other up. Returns the way to say it stands, or will not come. */
export function make(): () => void {
  const who = {};
  making.add(who);
  return () => {
    if (making.delete(who)) lookAgain();
  };
}

/** Resolves once no such scene is being made, or `seen` says that whoever asks is wanted after all. */
export async function whenMade(seen: () => boolean): Promise<void> {
  // a scene that comes onto the page together with whoever asks has had its say by then
  await null;
  while (making.size && !seen()) await new Promise<void>((go) => waiting.add(go));
}

/** `who` is up, drawn as `layer` (a page landscape needs no saying, and a cover says so with cover()).
 *  Returns the way to say it has gone (once). */
export function show(who: object, layer: Layer): () => void {
  const list = layer === "small" ? smalls : layer === "front" ? fronts : null;
  if (!list) return () => {};
  list.add(who);
  changed();
  return () => {
    if (list.delete(who)) changed();
  };
}

/** True while something lies in front of a picture drawn as `layer`. */
export function behind(layer: Layer): boolean {
  if (layer === "small") return false;
  if (smalls.size > 0) return true;
  if (layer === "front") return false;
  return fronts.size > 0 || (layer === "page" && covers > 0);
}

/** A full-screen picture now lies over the page's own. Returns the way to say it has gone (once). */
export function cover(): () => void {
  covers++;
  if (covers === 1) changed();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    covers--;
    if (covers === 0) changed();
  };
}

/** Calls `fn` whenever something in front comes or goes: a small picture, a front stage or a cover.
 *  Returns the way to stop. */
export function onLayers(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
