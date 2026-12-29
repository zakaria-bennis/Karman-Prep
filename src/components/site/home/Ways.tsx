// The ten ways Karman teaches. Each has one detailed picture that moves (WayArt.tsx): an object and a real diagram for
// that method, in ink and cream with one accent color of its own. Words from site-copy.ts (section 6), in the same
// order as the pictures. Laid out three, four, three (founder, 2026-12-28; ways.css); under reduced motion, or the
// footer's still button, every picture rests finished.
import type { CSSProperties } from "react";
import { WAYS, wayArt, wayBox, type ArtWords, type Way } from "./WayArt";
import WayFire from "./WayFire";

/** `only`: some of them, for another page. */
export default function Ways({
  items,
  words,
  only = WAYS,
}: {
  items: [string, string][];
  words: ArtWords;
  only?: readonly Way[];
}) {
  return (
    <ul className="ways">
      {only.map((way, k) => {
        const [name, line] = items[WAYS.indexOf(way)];
        return (
          <li
            className="rv"
            key={way}
            data-way={way}
            style={{ transitionDelay: `${(k % 4) * 80}ms` } as CSSProperties}
          >
            <div className="way-art" aria-hidden="true">
              {way === "trial" ? <WayFire /> : null}
              <svg viewBox={wayBox(way)}>{wayArt(way, words)}</svg>
            </div>
            <b>{name}</b>
            <span>{line}</span>
          </li>
        );
      })}
    </ul>
  );
}
