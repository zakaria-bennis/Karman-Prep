"use client";

// ============================================================
// useMeasuredWidth: the content width of a figure's container, so a narrow
// screen lays the figure out at its own width and its text stays at least
// 12px (boxForWidth / fitBox in the figure engine). SpecFigure (FigureFrame)
// and ChartFigure share it.
//
// The width is null on the server, so the figure renders its default box there
// (SSR-safe). In the browser it is measured before the first paint: drawn at the
// default box first, two graphs grew a moment later and pushed the choices down
// under the student's finger. The ref is a callback ref:
// when the measured element changes (a table spec becomes a drawn one, so the
// <figure> mounts later), the observer moves to the new element.
// ============================================================

import { useLayoutEffect, useState } from "react";

/**
 * Width changes this small (px) are ignored, so a scrollbar appearing or
 * subpixel rounding never makes the figure redraw back and forth.
 */
export const WIDTH_HYSTERESIS_PX = 2;

/** The next width to lay out at: `measured`, unless it is within the hysteresis of `old`. */
export function nextWidth(old: number | null, measured: number): number {
  const w = Math.floor(measured);
  return old !== null && Math.abs(w - old) <= WIDTH_HYSTERESIS_PX ? old : w;
}

/** The content width right now; 0 when the element has no layout (a hidden tab, a test without one). */
function contentWidth(el: Element): number {
  const { paddingLeft, paddingRight } = getComputedStyle(el);
  return el.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0);
}

/** [ref for the measured element, its content width in px or null before it is measured]. */
export function useMeasuredWidth<T extends Element>(): [(el: T | null) => void, number | null] {
  const [el, setEl] = useState<T | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  // after every draw and before its paint: two graphs are in a column until the room for a pair is known,
  // and then each has half of it
  // eslint-disable-next-line react-hooks/exhaustive-deps -- it settles: a width already known changes nothing
  useLayoutEffect(() => {
    const now = el ? contentWidth(el) : 0;
    if (now > 0) setWidth((old) => nextWidth(old, now));
  });
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth((old) => nextWidth(old, entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return [setEl, width];
}
