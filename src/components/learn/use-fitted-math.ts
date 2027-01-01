"use client";

import { type RefObject, useLayoutEffect } from "react";
import { fittedSize } from "./EquationLine";

/** The box whose width the words of `el` wrap in: its nearest ancestor that is laid out as a block. */
function blockOf(el: HTMLElement): HTMLElement | null {
  let box = el.parentElement;
  while (box && ["inline", "contents"].includes(getComputedStyle(box).display))
    box = box.parentElement;
  return box;
}

/** Where the words' box ends on the right, and how wide it is inside. */
function roomOf(box: HTMLElement): { right: number; width: number } {
  const edge = box.getBoundingClientRect();
  const css = getComputedStyle(box);
  const end = parseFloat(css.paddingRight) + parseFloat(css.borderRightWidth);
  const start = parseFloat(css.paddingLeft) + parseFloat(css.borderLeftWidth);
  return { right: edge.right - end, width: edge.width - start - end };
}

/** The span around the typeset math: its size is set there (globals.css holds the math itself at 1em). */
const holderOf = (math: HTMLElement) => math.parentElement as HTMLElement;

const piecesOf = (math: HTMLElement) =>
  [...math.querySelectorAll(".katex-html > *")].map((p) => p.getBoundingClientRect());

/**
 * Math in a sentence or an answer, kept inside its column. The typesetter breaks a formula only at a sign,
 * and a short one is held whole, so with large text on a phone the end of an answer ran off the screen and
 * under its icons. A formula that does not fit may first break at its signs; a piece still too wide is then
 * set smaller until all of it shows, as an equation on its own line is (EquationLine.tsx).
 */
export function useFittedMath(ref: RefObject<HTMLElement | null>, text: string, on: boolean) {
  useLayoutEffect(() => {
    const root = ref.current;
    const box = on && root ? blockOf(root) : null;
    if (!root || !box) return;
    let gone = false;
    const fit = () => {
      if (gone) return;
      for (const el of root.querySelectorAll<HTMLElement>("[data-loose]")) delete el.dataset.loose;
      const maths = [...root.querySelectorAll<HTMLElement>(".katex")].filter(
        (math) => !math.closest(".math-equation-line")
      );
      for (const math of maths) holderOf(math).style.fontSize = "";
      const room = roomOf(box);
      if (!(room.width > 0)) return;
      const over = maths.filter((math) => piecesOf(math).some((p) => p.right > room.right + 1));
      for (const math of over)
        for (let el = math.parentElement; el && el !== root; el = el.parentElement)
          if (el.matches("[data-nowrap], [data-short]")) el.dataset.loose = "";
      for (const math of over) {
        const widest = Math.max(0, ...piecesOf(math).map((p) => p.width));
        const size = parseFloat(getComputedStyle(math).fontSize);
        const fitted = fittedSize(widest, room.width, size);
        if (fitted < size) holderOf(math).style.fontSize = `${fitted}px`;
      }
    };
    fit();
    void document.fonts?.ready.then(fit); // the math font changes its width when it arrives
    if (typeof ResizeObserver === "undefined") return () => void (gone = true);
    // the column turned or the reading size changed; fitted again to the same size, it stays still
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => {
      gone = true;
      observer.disconnect();
    };
  }, [ref, text, on]);
}
