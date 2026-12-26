"use client";
// A short choice of math as it stands in the question, with the pieces a step is about lit on it. A piece alone
// reads as another choice: "5x" is not y = 5x + 2, and "x = −x" is not 1/28 + x = −x − 1/28.
import { useLayoutEffect, useRef, useState } from "react";
import type { Tone } from "@/lib/explanations/guide";
import MathText from "../../MathText";
import { choiceAsPrinted, slanted } from "./choice-words";
import { linesOf, rangesIn, type Box } from "./lit-places";
import styles from "./panel.module.css";

export type Piece = { id: string; words: string; tone: Tone };

export function WholeChoice({
  text,
  math,
  pieces,
  crossed = false,
  marks = false,
}: {
  text: string;
  /** Of a math question: stored in pieces ("\\(x\\) = 2\\(y\\)"), it is printed as one. */
  math: boolean;
  pieces: readonly Piece[];
  /** Ruled out: a line runs through it, over the lights. */
  crossed?: boolean;
  /** The choices test punctuation: a light takes in the choice's last mark, as in the question. */
  marks?: boolean;
}) {
  const holder = useRef<HTMLElement>(null);
  // the choice itself is the cell of the row: inside another element its size would not be watched
  const Holder = crossed ? "s" : "span";
  const [lit, setLit] = useState<(Box & { id: string; tone: Tone })[]>([]);
  const key = pieces.map((p) => `${p.id} ${p.tone} ${p.words}`).join("|");
  useLayoutEffect(() => {
    const el = holder.current;
    const words = el?.querySelector("[data-words]");
    if (!el || !words) return;
    const measure = () =>
      setLit(
        pieces.flatMap(({ id, tone, words: quote }) =>
          linesOf(el, rangesIn(words, quote, marks) ?? []).map((box) => ({ ...box, id, tone }))
        )
      );
    measure();
    // the row is not shown on a computer, and has no size until it is
    let here = true;
    // the first math of a page is measured before its letters have come
    void document.fonts?.ready.then(() => here && measure());
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(el);
    return () => {
      here = false;
      watch?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key holds all of the pieces
  }, [text, key, crossed, marks]);
  return (
    <Holder
      ref={holder}
      className={styles.whole}
      data-slant={(crossed && slanted(text)) || undefined}
    >
      {lit.map(({ id, tone, left, top, width, height }, i) => (
        <span
          key={`${id}-${i}`}
          aria-hidden="true"
          className={styles.wholeLit}
          data-tint={tone}
          style={{ left: left - 2, top: top - 1, width: width + 4, height: height + 2 }}
        />
      ))}
      <span data-words="">
        <MathText text={choiceAsPrinted(text, math)} serializedFunctionLines={math} />
      </span>
    </Holder>
  );
}
