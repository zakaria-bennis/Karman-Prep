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
 * - Covered: a full-screen picture lies over the page's own landscape (the Library's sky), so the
 *   landscape holds its last frame rather than drawing where nobody can see it.
 */

/** True while the page is pinched bigger than its own size: what shows of it is narrower than the page.
 *  (Not the scale alone: Safari's Page Zoom, in the aA menu, also sets a scale, and lays the page out
 *  narrower to match, so nothing is pinched and nothing need hold.) */
export function zoomed(): boolean {
  if (typeof window === "undefined" || !window.visualViewport) return false;
  return window.visualViewport.width < document.documentElement.clientWidth - 2;
}

/** Calls `fn` whenever the zoom changes (and so when it ends). Returns the way to stop. */
export function onZoom(fn: () => void, signal?: AbortSignal): () => void {
  const view = typeof window === "undefined" ? null : window.visualViewport;
  if (!view) return () => {};
  view.addEventListener("resize", fn, { passive: true, signal });
  return () => view.removeEventListener("resize", fn);
}

let covers = 0;
const uncovered = new Set<() => void>();

/** True while a full-screen picture lies over the page's own landscape. */
export function covered(): boolean {
  return covers > 0;
}

/** A full-screen picture now lies over the landscape. Returns the way to say it has gone (once). */
export function cover(): () => void {
  covers++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    covers--;
    if (covers === 0) for (const fn of uncovered) fn();
  };
}

/** Calls `fn` when the last cover goes. Returns the way to stop. */
export function onUncover(fn: () => void): () => void {
  uncovered.add(fn);
  return () => uncovered.delete(fn);
}
