"use client";

// Progress, the streak's own section (founder, 2026-12-29: "make it the entire bottom-right square section ... the flame
// and whatnot. Make it look all cool"). The streak's flame (flame/StreakFlame.tsx) drawn large, standing on the foot of
// the glass with its light on the glass behind it and sparks rising off it, and the count beside it in the serif of the
// predicted score. It grows with the streak as the small one does. With no streak the coal lies dark, and the words say
// how to light it. Every line's place is kept, so nothing here moves.
import { useMemo } from "react";
import { BigFlame } from "./flame/StreakFlame";
import lib from "./library.module.css";
import { usePortalData } from "./portalData";
import { streakOf, type DayLog, type Student } from "./progressData";
import styles from "./progressBoard.module.css";

/** The line under the count: what keeps it, or how it stands against the longest. */
export function streakSays(run: number, longest: number, kept: boolean): string {
  if (run === 0) return "Finish a task today to light it";
  if (!kept) return "Finish a task today to keep it";
  if (run === 1) return "Finish a task tomorrow for day 2";
  return run >= longest ? "Your longest yet" : `Your longest is ${longest} days`;
}

export default function ProgressStreak({ student, logs }: { student: Student; logs: DayLog[] }) {
  const { current: run, longest } = useMemo(() => streakOf(student, logs), [student, logs]);
  const kept = usePortalData()?.today.kept !== false;
  return (
    <section
      className={`${lib.glass} ${styles.streak}`}
      aria-label="Streak"
      data-out={run === 0 || undefined}
    >
      <BigFlame days={run} kept={kept} />
      <div className={styles.said}>
        <p className={styles.count}>{run}</p>
        <h2>day streak</h2>
        <p className={styles.keeps}>{streakSays(run, longest, kept)}</p>
      </div>
    </section>
  );
}
