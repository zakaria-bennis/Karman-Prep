"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * An equation on its own line (equation-line.css). One too long for its column is set smaller
 * until all of it shows: on a phone the end of a long equation, sometimes the "= 0", sat past the
 * edge with nothing to say so (founder, 2026-12-20). Never below MIN_PX, where it can still be
 * read; past that it slides, as before.
 */
const MIN_PX = 11;

/** The size (px) an equation is set at: `natural` and `size` are its width and size as designed. */
export function fittedSize(natural: number, room: number, size: number): number {
  if (!(natural > room) || !(room > 0)) return size;
  return Math.max(MIN_PX, Math.floor(((size * room) / natural) * 10) / 10);
}

/** The width (px) of the drawn math, whatever its box: from its first piece to its last. */
function drawnWidth(el: HTMLElement): number {
  const pieces = [...el.querySelectorAll(".katex-html > *")].map((p) => p.getBoundingClientRect());
  if (!pieces.length) return 0;
  return Math.max(...pieces.map((p) => p.right)) - Math.min(...pieces.map((p) => p.left));
}

export function EquationLine({ html, className }: { html: string; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const column = el?.parentElement?.closest<HTMLElement>("p, div, section, li, button");
    if (!el || !column) return;
    let gone = false;
    const fit = () => {
      if (gone) return;
      el.style.fontSize = "";
      delete el.dataset.tight;
      const limit = () => {
        const { paddingLeft, paddingRight } = getComputedStyle(el);
        return el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      };
      const natural = drawnWidth(el);
      if (natural <= limit() + 1) return;
      el.dataset.tight = ""; // the room kept at its left is given back first
      const size = parseFloat(getComputedStyle(el).fontSize);
      const fitted = fittedSize(natural, limit(), size);
      if (fitted < size) el.style.fontSize = `${fitted}px`;
    };
    fit();
    void document.fonts?.ready.then(fit); // the math font changes its width when it arrives
    if (typeof ResizeObserver === "undefined") return () => void (gone = true);
    let width = column.clientWidth;
    const observer = new ResizeObserver(() => {
      if (column.clientWidth === width) return;
      width = column.clientWidth;
      fit();
    });
    observer.observe(column);
    return () => {
      gone = true;
      observer.disconnect();
    };
  }, [html]);
  return <span ref={ref} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
