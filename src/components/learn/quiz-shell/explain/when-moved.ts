// Tells the mark layer when the words and figures it lit have moved. They move for many reasons: the pane
// changes width, the page is zoomed, a font or a figure arrives, a figure slides into place, the passage
// drops level with the question (use-lead-drop.ts), a table comes in row by row (use-figure-draw.ts).
// A slide changes no size, so nothing announces it: after anything that could start one, the places
// are watched each frame until they hold still and no figure is still being drawn in.
/** Watched until nothing has moved for this long, in milliseconds: on the clock, since a slow computer draws
 *  few frames. */
const REST = 400;
const WATCHED =
  // math is typeset and its brackets stretched after the words are there, which moves the words beside it
  "[data-ink-block], [data-ink-block] .katex, [data-ink-choice], [data-ink-choice] .katex, [data-ink-figure], [data-ink-figure] :is(svg, table, tr, td, th, rect[data-part])";

/** `ignore`, the layer the marks are in, says `data-moving` while they stand where things no longer are, and from
 *  the start until everything has come to rest the first time: they are drawn while the panel still slides in. */
export function whenMoved(pane: HTMLElement, ignore: HTMLElement | null, moved: () => void) {
  const watched = () => [...pane.querySelectorAll(WATCHED)];
  /** A figure still drawing itself in (one that loops never ends, so it is not waited for). */
  const drawing = () =>
    [...pane.querySelectorAll("[data-ink-figure]")].some((figure) =>
      figure
        .getAnimations?.({ subtree: true })
        .some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity)
    );
  const places = () => {
    const o = pane.getBoundingClientRect();
    return [o, ...watched().map((el) => el.getBoundingClientRect())]
      .map((r) => [r.left - o.left, r.top - o.top, r.width, r.height].map(Math.round).join())
      .join(" ");
  };
  let frame = 0;
  let still = 0;
  let since = performance.now();
  let was = places();
  /** Where the marks were last drawn; the first time, once everything has arrived. */
  let told: string | null = null;
  const look = () => {
    const now = places();
    still = now === was && !drawing() ? still + 1 : 0;
    if (!still) since = performance.now();
    was = now;
    const rested = performance.now() - since >= REST;
    // Still for a moment: the marks are drawn where things have come to rest. The first time beside a figure
    // the moment is longer, since a figure starts to draw itself in a little after the page is there.
    const wait = told === null && !!pane.querySelector("[data-ink-figure]");
    if (still >= 2 && (rested || !wait) && now !== told) {
      told = now;
      moved();
    }
    ignore?.toggleAttribute("data-moving", now !== told);
    frame = still < 2 || !rested ? requestAnimationFrame(look) : 0;
  };
  ignore?.toggleAttribute("data-moving", true);
  const watch = () => {
    still = 0;
    since = performance.now();
    if (!frame) frame = requestAnimationFrame(look);
  };
  watch();
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(watch);
  sizes?.observe(pane);
  for (const el of watched()) sizes?.observe(el);
  // a figure that arrives, or a slide that is a style changed each frame
  const changes = new MutationObserver((list) => {
    if (list.some((m) => !ignore?.contains(m.target))) watch();
  });
  changes.observe(pane, { subtree: true, childList: true, attributeFilter: ["style", "class"] });
  const split = pane.closest("[data-quiz-split-frame]");
  if (split) changes.observe(split, { attributeFilter: ["style"] });
  window.addEventListener("resize", watch);
  // a wide table that is swiped takes its lights along
  let swiped = 0;
  const swipe = (e: Event) => {
    if (!(e.target instanceof Element) || !e.target.closest("[data-ink-figure]")) return;
    cancelAnimationFrame(swiped);
    swiped = requestAnimationFrame(moved);
  };
  pane.addEventListener("scroll", swipe, { capture: true, passive: true });
  void document.fonts?.ready.then(watch);
  // the math's own letters are fetched when the first math is drawn, which can be after that
  document.fonts?.addEventListener?.("loadingdone", watch);
  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(swiped);
    pane.removeEventListener("scroll", swipe, { capture: true });
    sizes?.disconnect();
    changes.disconnect();
    document.fonts?.removeEventListener?.("loadingdone", watch);
    window.removeEventListener("resize", watch);
  };
}
