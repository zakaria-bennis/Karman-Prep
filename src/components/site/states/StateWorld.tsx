"use client";
// A state's own world behind its page (lib/states), over the site's valley until the page's end gives way to it.
// The words never wait for it: a still picture of the same place is there from the first paint, and stays, fading
// out at the page's end, where a device cannot draw the live one.
import { useEffect, useRef, useState } from "react";
import { keepCanvas, letCanvasGo } from "@/lib/flight/gl";
import type { StateName } from "@/lib/states";
import { motionPaused } from "../live/motion";
import styles from "./StateWorld.module.css";

/** The empty stretch of the page where the scene opens onto the valley. */
export const RISE_ID = "state-rise";

export default function StateWorld({ state }: { state: StateName }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const ks = document.getElementById("ks");
    const rise = document.getElementById(RISE_ID);
    if (!el || !ks || !rise) return;
    keepCanvas(el);
    const stop = new AbortController();
    const { signal } = stop;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    /** No live picture: the still one fades as the valley's part of the page comes in. */
    const onlyStill = () => {
      const fade = () => {
        const box = rise.getBoundingClientRect();
        const gone = (innerHeight - box.top) / Math.max(1, box.height);
        stage.current?.style.setProperty("opacity", String(1 - Math.min(1, Math.max(0, gone))));
        ks.toggleAttribute("data-above", gone > 0.5);
      };
      addEventListener("scroll", fade, { passive: true, signal });
      addEventListener("resize", fade, { passive: true, signal });
      fade();
    };
    void import("@/lib/states")
      .then(({ openWorld }) =>
        openWorld(state, el, {
          rise,
          still: () => reduce.matches || motionPaused(),
          night: () => ks.dataset.mode === "dark",
          onReady: () => setPainted(true),
          onAbove: (above) => ks.toggleAttribute("data-above", above),
        })
      )
      .then(
        (world) => {
          if (signal.aborted) return world.dispose();
          signal.addEventListener("abort", () => world.dispose());
          const wake = () => world.wake();
          const mode = new MutationObserver(wake);
          mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
          signal.addEventListener("abort", () => mode.disconnect());
          document.addEventListener("karman:motion", wake, { signal });
          reduce.addEventListener("change", wake, { signal });
        },
        () => signal.aborted || onlyStill()
      );
    return () => {
      stop.abort();
      ks.removeAttribute("data-above");
      letCanvasGo(el);
    };
  }, [state]);

  return (
    <div
      ref={stage}
      className={`${styles.stage} ${styles[state]}`}
      data-painted={painted || undefined}
      data-backdrop=""
      aria-hidden="true"
    >
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  );
}
