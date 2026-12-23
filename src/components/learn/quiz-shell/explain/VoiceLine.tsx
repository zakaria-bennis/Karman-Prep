"use client";
// The student's voice as it is heard: how loud each moment was, moving left as they speak. Drawn straight
// onto a canvas, since it changes every frame. Still, it is one row that grows and shrinks in place.
import { useEffect, useRef } from "react";
import styles from "./ask.module.css";

const STEP = 6;
const WIDE = 3;
/** A new mark this often, in ms. */
const EVERY = 60;

export function VoiceLine({ level, still }: { level: () => number; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    if (!el || !pen) return;
    const heard: number[] = [];
    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const loud = level();
      if (now - last >= EVERY) {
        heard.push(loud);
        last = now;
      }
      const scale = window.devicePixelRatio || 1;
      const [w, h] = [el.clientWidth, el.clientHeight];
      if (el.width !== Math.round(w * scale) || el.height !== Math.round(h * scale)) {
        el.width = Math.round(w * scale);
        el.height = Math.round(h * scale);
      }
      const room = Math.ceil(w / STEP) + 1;
      if (heard.length > room) heard.splice(0, heard.length - room);
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, w, h);
      pen.fillStyle = getComputedStyle(el).color;
      const slide = still ? 0 : ((now - last) / EVERY) * STEP;
      for (let i = 0; i < room; i++) {
        const x = w - i * STEP - slide - WIDE;
        const at = still ? loud * (0.6 + 0.4 * Math.sin(i * 1.7)) : heard[heard.length - 1 - i];
        const tall = Math.max(WIDE, (at ?? 0) * (h - 8));
        pen.globalAlpha = at === undefined ? 0.25 : 0.9;
        pen.beginPath();
        pen.roundRect(x, (h - tall) / 2, WIDE, tall, WIDE / 2);
        pen.fill();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [level, still]);
  return <canvas ref={canvas} className={styles.voice} aria-hidden="true" />;
}
