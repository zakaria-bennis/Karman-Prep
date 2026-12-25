// The seven ways Karman teaches a skill. Each has one detailed picture that moves (WayArt.tsx): an object
// and a real diagram for that method, in ink and cream with one accent colour of its own. Words from
// site-copy.ts (section 6), in the same order as the pictures. The layout is in painted.css (.ways); under
// reduced motion, or the footer's still button, every picture rests finished.
import type { CSSProperties } from "react";
import { wayArt, type ArtWords } from "./WayArt";

/** `only`: some of them, by their place in the list, for another page. */
export default function Ways({
  items,
  words,
  only = [...items.keys()],
}: {
  items: [string, string][];
  words: ArtWords;
  only?: number[];
}) {
  return (
    <ul className="ways">
      {only.map((way, k) => {
        const [name, line] = items[way];
        return (
          <li
            className="rv"
            key={name}
            data-way={way + 1}
            style={{ "--k": k, transitionDelay: `${k * 80}ms` } as CSSProperties}
          >
            <div className="way-art" aria-hidden="true">
              <svg viewBox="0 0 320 220">{wayArt(way, words)}</svg>
            </div>
            <b>{name}</b>
            <span>{line}</span>
          </li>
        );
      })}
    </ul>
  );
}
