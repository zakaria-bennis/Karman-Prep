"use client";

import { type RefObject, useLayoutEffect } from "react";
import { fittedSize } from "./EquationLine";
import { watchRoom } from "./watch-room";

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

/** Whether words held on one line, a unit after its number say, run past `right`. */
const runsPast = (held: HTMLElement, right: number) =>
  [...held.getClientRects()].some((r) => r.right > right + 1);

/** How much an explanation is enlarged by Text size (1 elsewhere, and in a browser that cannot say). */
const zoomOf = (el: HTMLElement) =>
  (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;

const piecesOf = (math: HTMLElement) =>
  [...math.querySelectorAll(".katex-html > *")].map((p) => p.getBoundingClientRect());

/** On how many lines a formula stands. */
const onLines = (pieces: DOMRect[]) =>
  pieces.filter(
    (p, i) => i > 0 && p.left < pieces[i - 1].left && p.bottom > pieces[i - 1].bottom + 1
  ).length + 1;

/**
 * Math in a sentence or an answer, kept inside its column. The typesetter breaks a formula only at a sign,
 * and a short one is held whole, so with large text on a phone the end of an answer ran off the screen and
 * under its icons. Words held together ("square centimeters.") may break when they do not fit. A formula that does not fit may first break at its signs; a piece still too wide is then
 * set smaller until all of it shows, as an equation on its own line is (EquationLine.tsx).
 */
export function useFittedMath(ref: RefObject<HTMLElement | null>, text: string) {
  useLayoutEffect(() => {
    const root = ref.current;
    // most text holds nothing together: nothing to measure or watch
    if (!root?.querySelector(".katex, [data-nowrap]")) return;
    const box = blockOf(root);
    if (!box) return;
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
      for (const held of root.querySelectorAll<HTMLElement>("[data-nowrap]"))
        if (!held.querySelector(".katex") && runsPast(held, room.right)) held.dataset.loose = "";
      for (const math of maths) {
        const pieces = piecesOf(math);
        if (getComputedStyle(math).display === "inline-block" && onLines(pieces) > 1)
          holderOf(math).dataset.loose = "";
      }
      const over = maths.filter((math) => piecesOf(math).some((p) => p.right > room.right + 1));
      for (const math of over)
        for (let el = math.parentElement; el && el !== root; el = el.parentElement)
          if (el.matches("[data-nowrap], [data-short]")) el.dataset.loose = "";
      for (const math of over) {
        const widest = Math.max(0, ...piecesOf(math).map((p) => p.width));
        const size = parseFloat(getComputedStyle(math).fontSize);
        const fitted = fittedSize(widest, room.width, size, zoomOf(box));
        if (fitted < size) holderOf(math).style.fontSize = `${fitted}px`;
      }
    };
    fit();
    void document.fonts?.ready.then(fit); // the math font changes its width when it arrives
    const stop = watchRoom(box, root, fit);
    return () => {
      gone = true;
      stop();
    };
  }, [ref, text]);
}
