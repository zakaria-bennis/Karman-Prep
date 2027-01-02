"use client";

// The right side of the first page: points of light that gather into what a tutor draws every day. A press holds the figure
// and another lets it go on. It stops out of sight, and with reduced motion one figure stands there.
import { useEffect, useRef, useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import type { Shapes as Made } from "./engine";
import s from "../open.module.css";

export default function Shapes() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const made = useRef<Made | null>(null);
  const [held, setHeld] = useState(false);
  const still = useStill();
  useEffect(() => {
    let gone = false;
    let near = true;
    const el = canvas.current!;
    const show = () => made.current?.seen(near && !document.hidden);
    const sight = new IntersectionObserver(([x]) => {
      near = x.isIntersecting;
      show();
    });
    sight.observe(el);
    document.addEventListener("visibilitychange", show);
    void import("./engine").then(({ startShapes }) => {
      if (gone) return;
      made.current = startShapes(el, still);
      show();
    });
    return () => {
      gone = true;
      sight.disconnect();
      document.removeEventListener("visibilitychange", show);
      made.current?.stop();
      made.current = null;
    };
  }, [still]);
  useEffect(() => made.current?.hold(held), [held]);
  return (
    <div
      className={s.shapes}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const at = canvas.current!.getBoundingClientRect();
        made.current?.hand(e.clientX - at.left, e.clientY - at.top, true);
      }}
      onPointerLeave={() => made.current?.hand(0, 0, false)}
    >
      {/* a canvas whose drawing is let go cannot be drawn on again, so each start has its own */}
      <canvas key={String(still)} ref={canvas} aria-hidden="true" />
      <p className={s.sr}>{W.open.shapes}</p>
      <button
        type="button"
        aria-pressed={held}
        aria-label={W.open.hold}
        onClick={() => setHeld(!held)}
      />
    </div>
  );
}
