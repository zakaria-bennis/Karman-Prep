"use client";
// The word for how it went ("Strong") on a small plate of glass, stuck on the card's top corner at a slant and
// a little over its edge: on the right, or now and then the left, a different one each time (founder,
// 2026-12-23, after a cartoon sticker that matched neither the text nor the portal).
import { useState } from "react";
import w from "./resultWord.module.css";

export function ResultWord({ words }: { words: string }) {
  const [corner] = useState(() => (Math.random() < 0.6 ? "right" : "left"));
  return (
    <h2 className={w.word} data-verdict data-corner={corner}>
      <span>{words}</span>
    </h2>
  );
}
