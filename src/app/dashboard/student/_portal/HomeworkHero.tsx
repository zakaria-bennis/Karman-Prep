"use client";

// The challenge question's picture, the whole of its way in: the fox as a hero, flying through the
// city with his cape streaming behind him (founder, 2026-11-16). By night the city is lit under a
// moon and stars; by day it stands in a bright sky. The city is four depths that slide past at four
// speeds, the nearest (the rooftops he skims) passing in front of him, so he is in among the
// buildings and not over a backdrop. The depths are painted once (heroCity.ts) and then only moved.
// Pinched bigger (data-zoomed), nothing in it moves, as with every moving picture (lib/flight/hold.ts):
// see homeworkHero.module.css. The hero himself is HeroKarman.tsx.
import { useEffect, useState, type CSSProperties } from "react";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import { TILE, WIDE, paintCity, paintStars, type Depth } from "./heroCity";
import { HeroKarman } from "./HeroKarman";
import styles from "./homeworkHero.module.css";

const DEPTHS: Depth[] = ["far", "mid", "near", "front"];

export function HeroFlight() {
  const [strips, setStrips] = useState<Partial<Record<Depth | "stars", string>>>({});
  // the city is painted for the page's own light, and again if that is switched
  useEffect(() => {
    const root = document.documentElement;
    let next: ReturnType<typeof setTimeout> | undefined;
    // one strip at a time, farthest first: all at once they held a slow phone for a third of a second, just as the page
    // could be used. What stood before stays until its own new one is ready.
    const paint = () => {
      clearTimeout(next);
      const night = root.getAttribute("data-kp-mode") !== "light";
      const waiting = [...DEPTHS];
      const one = () => {
        const d = waiting.shift();
        if (!d) return;
        const strip = paintCity(d, night);
        setStrips((had) => ({ ...had, [d]: strip }));
        next = setTimeout(one, 0);
      };
      setStrips((had) => ({ ...had, stars: night ? paintStars() : "" }));
      next = setTimeout(one, 0);
    };
    paint();
    const watch = new MutationObserver(paint);
    watch.observe(root, { attributes: true, attributeFilter: ["data-kp-mode"] });
    return () => {
      clearTimeout(next);
      watch.disconnect();
    };
  }, []);
  const pinched = usePinched();
  return (
    <span className={styles.flight} aria-hidden="true" data-zoomed={pinched || undefined}>
      {strips.stars && (
        <span className={styles.stars} style={{ backgroundImage: `url(${strips.stars})` }} />
      )}
      <span className={styles.orb} />
      <span className={styles.cloud} />
      <span className={styles.cloud} />
      {DEPTHS.slice(0, 3).map(
        (d) =>
          strips[d] && (
            <span
              key={d}
              className={styles.strip}
              data-depth={d}
              style={
                {
                  backgroundImage: `url(${strips[d]})`,
                  "--wide": WIDE[d] / TILE.h,
                } as CSSProperties
              }
            />
          )
      )}
      {/* wind going by */}
      <i className={styles.wind} />
      <i className={styles.wind} />
      <i className={styles.wind} />
      <span className={styles.flyer}>
        <HeroKarman />
      </span>
      {/* the rooftops nearest of all pass in front of him */}
      {strips.front && (
        <span
          className={styles.strip}
          data-depth="front"
          style={
            {
              backgroundImage: `url(${strips.front})`,
              "--wide": WIDE.front / TILE.h,
            } as CSSProperties
          }
        />
      )}
    </span>
  );
}
