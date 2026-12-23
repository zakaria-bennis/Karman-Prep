// The word for how it went ("Strong"), written beside the ring at a slant, the way Minecraft's splash line
// leans on its title: the score's own lettering, in the score's own color, with nothing round it. It was a
// cartoon sticker for a day, and matched neither the text nor the portal (founder, 2026-12-23).
import w from "./resultWord.module.css";

/** Two short lines rather than one long one, so it stays beside the ring: "Getting" over "there". */
export function linesOf(words: string): string[] {
  const parts = words.split(" ");
  if (parts.length < 2) return [words];
  const half = Math.ceil(parts.length / 2);
  return [parts.slice(0, half).join(" "), parts.slice(half).join(" ")];
}

export function ResultWord({ words }: { words: string }) {
  const lines = linesOf(words);
  return (
    <h2 className={w.word} data-verdict data-two={lines.length > 1 || undefined}>
      <span>
        {lines.map((line, i) => (
          <span key={i}>{line} </span>
        ))}
      </span>
    </h2>
  );
}
