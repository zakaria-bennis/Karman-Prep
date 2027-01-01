"use client";
// The living picture behind the exam card. It loads only the scene and the half (day or night) the card shows,
// rests while it is off the screen or the device is under strain, paints one still moment with motion turned off,
// and shows the scene's still picture where there is no graphics card.
import { useEffect, useRef, useState } from "react";
import { onStrain, strained } from "@/lib/flight/strain";
import { calm } from "../homeworkMotion";
import type { ExamSceneEntry } from "./scenes";
import { Stage, type Painter } from "./stage";
import styles from "./examScene.module.css";
import { MOTION_EVENT } from "@/lib/painting/motion";

/** The moment shown with motion turned off. */
const STILL_AT = 21;
/** Pixels painted at most, so a large sharp screen costs no more than a laptop's. */
const MOST = 1_000_000;

export function ExamScene({
  scene,
  day,
  near,
}: {
  scene: ExamSceneEntry;
  day: boolean;
  /** How near exam day is, 0 to 1 (scenes.ts, nearness). */
  near: number;
}) {
  return <Living key={`${scene.id}-${day}`} scene={scene} day={day} near={near} />;
}

function Living({ scene, day, near }: { scene: ExamSceneEntry; day: boolean; near: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const goal = useRef(near);
  const nudge = useRef<() => void>(() => {});
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    goal.current = near;
    nudge.current();
  }, [near]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let gone = false;
    let stage: Stage | null = null;
    let painter: Painter | null = null;
    let frame = 0;
    let seen = true;
    let last = 0;
    let spent = 0;
    let shown = goal.current;

    const paint = (now: number) => {
      frame = 0;
      if (gone || !painter) return;
      // sixty a second at most
      if (last && now - last < 12) return wake();
      // time stands still while it rests, so it goes on from where it was
      spent += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const still = calm();
      shown = still ? goal.current : shown + (goal.current - shown) * 0.03;
      painter.paint({ t: still ? STILL_AT : STILL_AT + spent, near: shown });
      canvas.dataset.painted = "";
      if (!still && seen && !document.hidden && !strained()) wake();
      else last = 0;
    };
    const wake = () => {
      if (!frame && !gone) frame = requestAnimationFrame(paint);
    };
    nudge.current = wake;

    const fit = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST / Math.max(1, w * h)));
      const size = [Math.max(1, Math.round(w * sharp)), Math.max(1, Math.round(h * sharp))];
      const changed = canvas.width !== size[0] || canvas.height !== size[1];
      if (changed) [canvas.width, canvas.height] = size;
      return changed;
    };
    // everything a scene paints into has the card's size, so a new size opens it again on the same card
    let opening = 0;
    const open = async () => {
      const mine = ++opening;
      try {
        const half = await (day ? scene.day() : scene.night());
        if (gone || mine !== opening) return;
        stage ??= new Stage(canvas);
        const ready = await half.open(stage);
        if (gone || mine !== opening) return;
        painter = ready;
        wake();
      } catch {
        if (!gone && mine === opening) setFlat(true);
      }
    };

    fit();
    void open();
    let settle = 0;
    const sizes = new ResizeObserver(() => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => fit() && void open(), 160);
    });
    sizes.observe(canvas);
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
    });
    watch.observe(canvas);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener(MOTION_EVENT, wake);
    const eased = onStrain(wake);
    const lost = () => setFlat(true);
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      sizes.disconnect();
      watch.disconnect();
      eased();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener(MOTION_EVENT, wake);
      canvas.removeEventListener("webglcontextlost", lost);
      stage?.close();
    };
  }, [scene, day]);

  if (flat)
    return (
      <span
        className={styles.scene}
        data-painted=""
        style={{
          backgroundImage: `url(/exam-scenes/${scene.id}/still-${day ? "day" : "night"}.webp)`,
        }}
        aria-hidden="true"
      />
    );
  return <canvas ref={ref} className={styles.scene} aria-hidden="true" />;
}
