"use client";
// The streak's flame, beside its words wherever they are said (founder, 2026-12-23: a small, realistic one that serves as an icon, "an
// ember" on a short streak and "a roaring flame" on a long one). Each size is burning gas worked out in 3D and
// recorded as a loop (scripts/streak-flame). It burns lower until the day's first task is done, and the first time
// Today is seen after that it leaps up. The words say the number, so this is only the picture.
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useStill } from "@/lib/painting/useStill";
import styles from "./streakFlame.module.css";

/** Each size: the first day of it, and how wide and tall it stands in the corner of Today (--flame: times larger). */
export const SIZES = [
  { from: 30, name: "roar", w: 23, h: 40 },
  { from: 14, name: "large", w: 21, h: 40 },
  { from: 7, name: "middle", w: 21, h: 32 },
  { from: 3, name: "small", w: 19, h: 27 },
  { from: 0, name: "ember", w: 22, h: 17 },
] as const;
export const sizeFor = (days: number) => SIZES.find((s) => days >= s.from) ?? SIZES[4];

/** The same five drawn large, for the streak's own section on Progress: how wide and tall each stands there. */
const BIG = {
  roar: { w: 99, h: 176 },
  large: { w: 92, h: 172 },
  middle: { w: 92, h: 140 },
  small: { w: 85, h: 120 },
  ember: { w: 99, h: 75 },
} as const;

/** Sparks off a burning flame: where each leaves it, how far it drifts, how long it lives and when it starts. */
const SPARKS = [
  [-16, -22, 2.9, 0],
  [12, 26, 3.6, 1.1],
  [-4, 14, 3.2, 2.2],
  [20, -10, 4.1, 0.6],
  [4, -30, 3.4, 1.8],
] as const;

/** Today, once the flame has been seen to leap. */
const SEEN = "kp-flame-day";
const today = () => new Date().toLocaleDateString("en-CA");
const firstLook = () => {
  try {
    if (window.localStorage.getItem(SEEN) === today()) return false;
    window.localStorage.setItem(SEEN, today());
    return true;
  } catch {
    return false;
  }
};
const LEAP: Keyframe[] = [
  { transform: "scale(0.74, 0.6)", filter: "brightness(0.8)" },
  { transform: "scale(1.1, 1.3)", filter: "brightness(1.2)", offset: 0.4 },
  { transform: "scale(0.97, 0.94)", filter: "brightness(1)", offset: 0.72 },
  { transform: "none", filter: "brightness(1)" },
];

type Props = {
  days: number;
  kept: boolean;
  /** Today's own: it leaps up once, the first time it is seen after the day's first task. */
  leaps?: boolean;
};

/** The flame and its words on one line: the coal's foot is level with theirs. */
export function StreakLine({ children, ...flame }: Props & { children: ReactNode }) {
  return (
    <span className={styles.line}>
      <StreakFlame {...flame} />
      {children}
    </span>
  );
}

export function StreakFlame({ days, kept, leaps }: Props) {
  const still = useStill();
  const picture = useRef<HTMLImageElement>(null);
  const size = sizeFor(days);

  useEffect(() => {
    if (!leaps || !kept || !firstLook() || still) return;
    picture.current?.animate?.(LEAP, { duration: 1100, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [leaps, kept, still]);

  return (
    <span className={styles.flame} data-size={size.name} data-low={!kept || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a moving picture, already at its own size */}
      <img
        ref={picture}
        src={`/images/streak/${size.name}${still ? "-still" : ""}.webp`}
        alt=""
        width={size.w}
        height={size.h}
        decoding="async"
      />
    </span>
  );
}

/** The flame drawn large (ProgressStreak.tsx). With no streak its coal lies dark; a flame of three days or more throws
 *  sparks. */
export function BigFlame({ days, kept }: { days: number; kept: boolean }) {
  const still = useStill();
  const { name } = sizeFor(days);
  const { w, h } = BIG[name];
  const out = days === 0;
  return (
    <span className={styles.big} data-out={out || undefined} data-low={!kept || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a moving picture, already at its own size */}
      <img
        src={`/images/streak/big-${name}${still || out ? "-still" : ""}.webp`}
        alt=""
        width={w}
        height={h}
        decoding="async"
      />
      {!still &&
        name !== "ember" &&
        SPARKS.map(([x, drift, life, wait]) => (
          <i
            key={x}
            style={
              {
                "--x": `${x}px`,
                "--drift": `${drift}px`,
                "--rise": `${h * 0.95}px`,
                animationDuration: `${life}s`,
                animationDelay: `${-wait}s`,
              } as CSSProperties
            }
          />
        ))}
    </span>
  );
}
