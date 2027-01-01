// A number that counts up or down. Without GSAP: it stands on pages that have no other motion to bring it for.
import { useEffect, useRef, useState } from "react";
import { calm } from "./clock";

const COUNT_MS = 900;

/** A number that counts to its new value (hours left, a price). */
export function useCount(value: number, places = 1) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (calm() || from.current === value) {
      from.current = value;
      return setShown(value);
    }
    const start = from.current;
    let began: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      began ??= now;
      const part = Math.min(1, (now - began) / COUNT_MS);
      // quick at first, then it settles
      from.current = part === 1 ? value : start + (value - start) * (1 - (1 - part) ** 3);
      setShown(from.current);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const step = 10 ** places;
  return Math.round(shown * step) / step;
}
