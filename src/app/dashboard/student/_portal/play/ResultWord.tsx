"use client";
// The word for how it went ("Strong"), the way Minecraft's title screen says its splash line (founder,
// 2026-12-23): pixel letters in bright yellow with a hard shadow one square down and across, leaning up over
// the corner of the card with nothing behind them, and beating twice a second. It lands on the right corner,
// now and then the left, a different one each time. A long one is set smaller, as Minecraft does.
import { useMemo, useState } from "react";
import { pathOf, squaresOf, TALL } from "./pixel-letters";
import w from "./resultWord.module.css";

/** The side of one square in pixels, and the widest a word may be. */
const SQUARE = 3;
const WIDEST = 132;

export function ResultWord({ words }: { words: string }) {
  const [corner] = useState(() => (Math.random() < 0.6 ? "right" : "left"));
  const { wide, path } = useMemo(() => {
    const { squares, wide } = squaresOf(words);
    return { wide, path: pathOf(squares) };
  }, [words]);
  const square = Math.min(SQUARE, WIDEST / (wide + 1));
  return (
    <h2 className={w.word} data-verdict data-corner={corner}>
      <span className="sr-only">{words}</span>
      <svg
        viewBox={`0 0 ${wide + 1} ${TALL + 1}`}
        width={(wide + 1) * square}
        height={(TALL + 1) * square}
        aria-hidden="true"
      >
        <path className={w.shade} d={path} transform="translate(1 1)" />
        <path className={w.ink} d={path} />
      </svg>
    </h2>
  );
}
