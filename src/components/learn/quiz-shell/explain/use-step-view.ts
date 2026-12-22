// The steps scroll between a figure that stays above them and the Back and Next that stay below (Walk.tsx).
// Both lie on the pane's own glass, with no plate behind them, so the steps fade out just before they reach
// either: this keeps the two edges of that fade in place as the pane scrolls. A press of Next brings the
// step in hand into view between them.
import { useEffect, useRef, type RefObject } from "react";

/** Longer than any move of the pane or of the steps. */
const SETTLE = 900;

const scrollerOf = (from: HTMLElement): HTMLElement | null => {
  let at = from.parentElement;
  while (at && !/auto|scroll/.test(getComputedStyle(at).overflowY)) at = at.parentElement;
  return at;
};

export function useStepView(
  parts: {
    figure: RefObject<HTMLElement | null>;
    list: RefObject<HTMLElement | null>;
    move: RefObject<HTMLElement | null>;
  },
  { open, stop, reduced }: { open: boolean; stop: number; reduced: boolean }
) {
  const { figure, list, move } = parts;
  useEffect(() => {
    const steps = list.current;
    if (!open || !steps) return;
    const [top, foot] = [figure.current, move.current];
    const pane = scrollerOf(steps);
    // both stay clear of the pane's edge by its padding
    const edge = (side: "paddingTop" | "paddingBottom") =>
      pane ? parseFloat(getComputedStyle(pane)[side]) || 0 : 0;
    const level = () => {
      const box = steps.getBoundingClientRect();
      const set = (name: string, px: number) =>
        steps.style.setProperty(name, `${Math.max(0, Math.round(px))}px`);
      set("--under", top ? top.getBoundingClientRect().bottom - box.top : 0);
      set("--over", foot ? box.bottom - foot.getBoundingClientRect().top : 0);
      set("--figure", top ? top.offsetHeight + edge("paddingTop") : 0);
      set("--foot", foot ? foot.offsetHeight + edge("paddingBottom") : 0);
    };
    // the pane may still be rising, or the steps settling, when they open: follow them there
    let frame = 0;
    const until = performance.now() + SETTLE;
    const follow = () => {
      level();
      if (performance.now() < until) frame = requestAnimationFrame(follow);
    };
    follow();
    const target: HTMLElement | Window = pane ?? window;
    target.addEventListener("scroll", level, { passive: true });
    window.addEventListener("resize", level);
    // the figure is drawn after the page, and text can be made larger
    const size = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(level);
    for (const el of [pane, steps, top, foot]) if (el) size?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener("scroll", level);
      window.removeEventListener("resize", level);
      size?.disconnect();
    };
  }, [figure, list, move, open]);

  // only a move to another step brings it into view, never the opening
  const seen = useRef(stop);
  useEffect(() => {
    if (seen.current === stop) return;
    seen.current = stop;
    if (open)
      list.current
        ?.querySelector("[aria-current]")
        ?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [list, open, stop, reduced]);
}
