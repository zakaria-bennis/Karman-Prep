// Says when the words of a pane may have moved, so that what is drawn behind them goes along. A change of size
// says so at once, but not every move is one, and a turned phone passes through a layout it does not keep: after
// anything that moves words, the pane is looked at again until nothing has moved for a moment (wave 1,
// 2027-01-01: after a turn, highlights stood on the words beside theirs until the page was scrolled).

/** Looked at until nothing has happened for this long, in milliseconds. */
export const REST = 500;
/** A few looks a second are enough to put right what the first one missed. */
const EVERY = 100;

export function followWords(pane: HTMLElement, look: () => void): () => void {
  let until = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const again = () => {
    look();
    timer = performance.now() < until ? setTimeout(again, EVERY) : undefined;
  };
  const moved = () => {
    until = performance.now() + REST;
    timer ??= setTimeout(again, EVERY);
  };
  // the page itself, and what is in it: words can move without the page growing
  const sizes =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          look();
          moved();
        });
  for (const part of [pane, ...pane.children, ...pane.querySelectorAll("[data-ink-block]")])
    sizes?.observe(part);
  window.addEventListener("resize", moved);
  document.addEventListener("scroll", moved, { capture: true, passive: true });
  document.fonts?.addEventListener?.("loadingdone", moved);
  return () => {
    clearTimeout(timer);
    sizes?.disconnect();
    window.removeEventListener("resize", moved);
    document.removeEventListener("scroll", moved, { capture: true });
    document.fonts?.removeEventListener?.("loadingdone", moved);
  };
}
