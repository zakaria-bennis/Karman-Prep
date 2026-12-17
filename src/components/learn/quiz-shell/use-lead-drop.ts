"use client";
// Side by side, the left pane's first line sits level with the question's first line on the right
// (founder, 2026-12-09: "I want the top line of whatever passage is on the left pane to be
// vertically in line with the question on the right-hand pane"). The question pane starts with
// its header (number, mark for review), so the left pane's content drops by the difference,
// measured after layout and again whenever either pane changes size.
import { useLayoutEffect, type RefObject } from "react";

/** The box of an element's first line of text, or of the element itself when it opens with a
 *  figure or has no text. */
export function firstLineBox(el: Element): DOMRect | null {
  const walker = el.ownerDocument.createTreeWalker(
    el,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.ELEMENT_NODE) {
      const e = n as Element;
      if (e.matches("svg, img, canvas, [data-ink-figure], table")) return e.getBoundingClientRect();
      continue;
    }
    if (!n.textContent?.trim()) continue;
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(n);
    const rect = range.getClientRects()[0];
    if (rect && rect.height > 0) return rect;
  }
  return null;
}

/** Where a line sits from the top of its scrolling pane, so scrolling does not change it. */
function fromTop(box: DOMRect, el: Element): number {
  const scroll = el.closest("[data-quiz-scroll]");
  if (!scroll) return box.top;
  return box.top - scroll.getBoundingClientRect().top + scroll.scrollTop;
}

/** The left pane's first line (or figure) measured against the question's first line. A figure
 *  lines up its top with the top of the question's line; text lines up line bottom with line
 *  bottom, which keeps the two baselines level within a pixel at these sizes. */
export function leadDrop(frame: HTMLElement): number | null {
  const lead = frame.querySelector(
    '[data-quiz-page="left"] [data-quiz-pane="passage"] > :first-child'
  );
  const ask = frame.querySelector('[data-quiz-page="right"] [data-ink-block="stem"]');
  if (!lead || !ask) return null;
  const a = firstLineBox(lead);
  const b = firstLineBox(ask);
  if (!a || !b) return null;
  const current = parseFloat(getComputedStyle(lead).marginTop) || 0;
  const figure = firstTextNode(lead) === null;
  const left = figure ? fromTop(a, lead) : fromTop(a, lead) + a.height;
  const right = figure ? fromTop(b, ask) : fromTop(b, ask) + b.height;
  return Math.max(0, Math.round(right - left + current));
}

function firstTextNode(el: Element): Node | null {
  const walker = el.ownerDocument.createTreeWalker(
    el,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.ELEMENT_NODE) {
      if ((n as Element).matches("svg, img, canvas, [data-ink-figure], table")) return null;
      continue;
    }
    if (n.textContent?.trim()) return n;
  }
  return null;
}

export function useLeadDrop(
  area: RefObject<HTMLElement | null>,
  active: boolean,
  deps: readonly unknown[]
) {
  useLayoutEffect(() => {
    const box = area.current;
    if (!box || !active) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const frame = box.querySelector<HTMLElement>(
          '[data-quiz-split-frame]:not(:has([data-exiting="true"]))'
        );
        if (!frame) return;
        const drop = leadDrop(frame);
        if (drop !== null) frame.style.setProperty("--lead-drop", `${drop}px`);
      });
    };
    measure();
    // older browsers and test pages have no ResizeObserver: then it is measured on change only
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    box.querySelectorAll("[data-quiz-page]").forEach((p) => ro?.observe(p));
    void document.fonts?.ready.then(measure);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller names what to re-measure on
  }, [active, ...deps]);
}
