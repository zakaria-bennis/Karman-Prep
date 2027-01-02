"use client";

// The lake behind the application and behind the page that follows it, at the hour it is given.
import { useCallback, useEffect, useRef, useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { startLake, type Lake } from "./lake/engine";
import s from "./form.module.css";

export function useSky(day: number) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lake = useRef<Lake | null>(null);
  const [up, setUp] = useState(false);
  const calm = useStill();
  const opening = useRef(day);
  useEffect(() => {
    if (!canvas.current) return;
    const made = startLake(canvas.current, opening.current, () => setUp(true));
    lake.current = made;
    return () => made?.stop();
  }, []);
  useEffect(() => lake.current?.still(calm), [calm]);
  const sky = (
    <div className={s.sky} aria-hidden="true">
      <canvas ref={canvas} data-up={up || undefined} />
    </div>
  );
  /** It draws less often while somebody types or records. */
  const rest = useCallback((on: boolean) => lake.current?.rest(on), []);
  return { sky, lake, calm, rest };
}
