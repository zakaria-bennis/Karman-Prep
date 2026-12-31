"use client";

// A banner on a living scene (exam-scenes/), with room for words at the left and a clock or a button at the
// right: the week's full-length exam on Today (ExamBanner, HomeworkBits.tsx) and the next session or class on a
// parent's Home.
import { useLayoutEffect, useState, type ReactNode } from "react";
import { ExamScene } from "./exam-scenes/ExamScene";
import { nearness, type ExamSceneEntry } from "./exam-scenes/scenes";
import { cut, two } from "./homeworkMotion";
import { DAY } from "./progressData";
import styles from "./sceneBanner.module.css";

export function SceneBanner({
  scene,
  left,
  label,
  words,
  before,
  stacked = false,
  className = "",
  children,
  ...rest
}: {
  scene: ExamSceneEntry;
  /** Milliseconds until its day: the scene grows as it comes near. */
  left: number;
  /** What the banner is, for a screen reader. */
  label: string;
  words: ReactNode;
  /** What stands before the words. */
  before?: ReactNode;
  /** On a phone the clock stands under the words. */
  stacked?: boolean;
  className?: string;
  /** The clock or the button. */
  children?: ReactNode;
  "data-open"?: boolean;
}) {
  // which half: the page's own light or dark
  const [mode, setMode] = useState<"day" | "night">("night");
  // before the first paint, so the scene never opens in the other light
  useLayoutEffect(() => {
    const root = document.documentElement;
    const read = () => setMode(root.getAttribute("data-kp-mode") === "light" ? "day" : "night");
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["data-kp-mode"] });
    return () => watch.disconnect();
  }, []);
  return (
    <section
      className={`${styles.banner} ${className}`}
      aria-label={label}
      data-stacked={stacked || undefined}
      {...rest}
    >
      <ExamScene scene={scene} day={mode === "day"} near={nearness(left / DAY)} />
      {before}
      <div className={styles.words}>{words}</div>
      {children}
    </section>
  );
}

/** What is left, in days, hours, minutes and seconds, a pane each. */
export function Clock({ ms }: { ms: number }) {
  const t = cut(ms);
  const cells: [number, string][] = [
    [t.days, "days"],
    [t.hours, "hours"],
    [t.minutes, "min"],
    [t.seconds, "sec"],
  ];
  return (
    <span className={styles.clock} role="timer" aria-live="off">
      {cells.map(([n, word]) => (
        <span key={word}>
          {/* the server and the browser read the time a moment apart */}
          <b suppressHydrationWarning>{two(n)}</b>
          {word}
        </span>
      ))}
    </span>
  );
}
