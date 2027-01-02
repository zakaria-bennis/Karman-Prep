"use client";
// The rows at the end of an exam and of the level check are mirrored glass (lib/glass/mirror.ts), and only
// their number is colored: whole rows of red, orange and yellow pulled the eye off the page's button
// (founder, 2026-12-25).
import { useEffect, useRef, useState } from "react";
import { mirror } from "@/lib/glass/mirror";
import { onStill, prefersStill } from "@/lib/painting/motion";
import e from "./ending.module.css";

/** The glass itself: the first thing in a row that has `e.glass`. */
export function Mirror() {
  const pane = useRef<HTMLCanvasElement>(null);
  useEffect(() => (pane.current ? mirror(pane.current) : undefined), []);
  return <canvas ref={pane} className={e.mirror} aria-hidden="true" />;
}

/** The row's number, in its color. It counts up once as the row comes in. */
export function Cost({ n, unit, wait = 0 }: { n: number; unit: string; wait?: number }) {
  const [shown, setShown] = useState(n);
  useEffect(() => {
    if (prefersStill()) return setShown(n);
    let frame = 0;
    const from = performance.now() + wait;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - from) / 900));
      setShown(Math.round(n * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    setShown(0);
    frame = requestAnimationFrame(step);
    const off = onStill(() => {
      cancelAnimationFrame(frame);
      setShown(n);
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [n, wait]);
  return (
    <span className={e.cost}>
      <span className="sr-only">{`${n} ${unit}`}</span>
      {/* the full number holds the width, so nothing beside it moves while it counts */}
      <b aria-hidden="true" data-full={n}>
        <span>{shown}</span>
      </b>
      <span aria-hidden="true">{unit}</span>
    </span>
  );
}
