"use client";

// What /dev/valleys puts behind the real home page: the home page's drawn landscape from before the filmed
// descent (./flight), at one level of clean, flown as the page scrolls. It follows the page's own light or
// dark switch (data-mode on #ks) and the footer's "Hold the painting still"; reduced motion holds it still.
import { useEffect, useRef, useState } from "react";
import { motionPaused } from "@/components/site/live/motion";
import { keepCanvas, letCanvasGo } from "./flight/gl";

const stillNow = () => matchMedia("(prefers-reduced-motion: reduce)").matches || motionPaused();

export default function ValleyStage({ clean, pixels }: { clean: 0 | 1 | 2 | 3; pixels?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const ks = document.getElementById("ks");
    if (!el || !ks) return;
    keepCanvas(el);
    let gone = false;
    let dispose: (() => void) | null = null;
    // the live film's wrapper (SiteFootage, hidden here) also writes data-light when the mode or the
    // motion switch changes; these listeners are added after it, so they put the landscape's light back
    let light = "day";
    const ownLight = () => {
      ks.dataset.light = light;
    };
    // the landscape loads in its own chunk, after the page is up
    void import("./flight/engine").then(({ Flight }) => {
      if (gone) return;
      const flight = new Flight(el, {
        still: stillNow,
        night: () => ks.dataset.mode === "dark",
        clean,
        pixels,
        onReady: () => setPainted(true),
        onLight: (now) => {
          light = now === "night" ? "night" : "day";
          ownLight();
        },
      });
      if (!flight.start()) return;
      // the page's opening (HeroLab.tsx asks for it with data-intro): the sun climbs as the mist drains
      const open = () => {
        if (ks.dataset.intro) flight.open();
      };
      open();
      const wake = () => {
        ownLight();
        flight.wake();
      };
      const mode = new MutationObserver(wake);
      mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
      const reduce = matchMedia("(prefers-reduced-motion: reduce)");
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
    });
    return () => {
      gone = true;
      dispose?.();
      letCanvasGo(el);
    };
  }, [clean, pixels]);

  return (
    <div className="vx-stage" data-painted={painted || undefined} aria-hidden="true">
      <canvas ref={canvas} className="vx-canvas" />
    </div>
  );
}
