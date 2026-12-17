"use client";

// The background of the site: the drawn valley the home page flew before the filmed descent, a little
// cleaner (lib/valley; founder, 2026-12-11: "the version prior to changing to the space one"). The home page
// flies it as the page scrolls, from above the clouds, down through them and along the valley to the sea;
// every other page rests high in the haze (`rest`, founder, 2026-12-16: one world, no space), where only the
// water, the clouds and the mist move. The guided forms still fly the filmed descent (SiteFootage).
// It follows the page's light or dark switch (data-mode on #ks) and the footer's "Hold the painting still";
// reduced motion holds it still. It stops while the tab is hidden and holds its last picture while the page
// is pinched bigger (lib/flight/hold.ts). The engine loads in its own chunk after the page is up, so the
// words never wait for it. A browser that cannot draw it keeps the still sky behind (SiteValley.module.css).
import { useEffect, useRef, useState } from "react";
import { keepCanvas, letCanvasGo } from "@/lib/flight/gl";
import { motionPaused } from "./live/motion";
import styles from "./SiteValley.module.css";

/** Where a page other than home rests on the route: high up, in the pale haze where the home page's
 *  headline sits, with faint peaks in the mist (dawn light by day, night in dark mode). Measured on the
 *  picture robot against 0 and 0.07 over Schools, For tutors, Program, Pricing and Private, phone and laptop,
 *  light and dark: the fewest lines under 4.5 to 1 (2026-12-16). */
const REST_AT = 0.03;

export default function SiteValley({ rest = false }: { rest?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const ks = document.getElementById("ks");
    if (!el || !ks) return;
    keepCanvas(el);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => reduce.matches || motionPaused();
    // the page's films and drawings pause with the background (.still-motion), and the words take the
    // glow of the hour the landscape shows (painted.css)
    let light = ks.dataset.mode === "light" ? "day" : "night";
    const mark = () => {
      ks.classList.toggle("still-motion", still());
      ks.dataset.light = light;
    };
    mark();
    let gone = false;
    // the intro waits on its sunrise until the valley is drawn, or this browser cannot draw it (intro/boot.ts)
    const ready = () => {
      ks.dataset.valley = "ready";
      document.dispatchEvent(new Event("karman:valley-ready"));
    };
    let dispose: (() => void) | null = null;
    // a page's opening (HeroLab.tsx) waits for the background to begin; a resting valley is there at once
    const opened = () => document.dispatchEvent(new Event("karman:opened"));
    if (rest) {
      if (ks.dataset.intro) opened();
      document.addEventListener("karman:intro", opened);
    }
    void import("@/lib/valley/engine").then(({ Flight }) => {
      if (gone) return;
      const flight = new Flight(el, {
        still,
        night: () => ks.dataset.mode === "dark",
        onReady: () => {
          setPainted(true);
          ready();
        },
        rest: rest ? REST_AT : undefined,
        onLight: (now) => {
          light = now === "night" ? "night" : "day";
          ks.dataset.light = light;
        },
      });
      if (!flight.start()) return ready();
      // the page's intro asks for it with data-intro as it hands over (intro/boot.ts): the sun climbs as
      // the mist drains
      const open = () => {
        if (rest || !ks.dataset.intro) return;
        flight.open();
      };
      open();
      const wake = () => {
        mark();
        flight.wake();
      };
      const mode = new MutationObserver(wake);
      mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
      document.addEventListener("karman:motion", wake);
      document.addEventListener("karman:intro", open);
      reduce.addEventListener("change", wake);
      dispose = () => {
        mode.disconnect();
        document.removeEventListener("karman:motion", wake);
        document.removeEventListener("karman:intro", open);
        reduce.removeEventListener("change", wake);
        flight.dispose();
      };
    }, ready);
    return () => {
      gone = true;
      document.removeEventListener("karman:intro", opened);
      dispose?.();
      letCanvasGo(el);
    };
  }, [rest]);

  return (
    <div
      className={rest ? `${styles.stage} ${styles.rest}` : styles.stage}
      data-painted={painted || undefined}
      data-backdrop=""
      aria-hidden="true"
    >
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  );
}
