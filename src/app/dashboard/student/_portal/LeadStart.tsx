"use client";
// The bright Start of the day's first card (HomeworkList.tsx): the same button as every other Start (founder, 2026-12-23:
// "keep it consistent"), and pressing anywhere on the card presses it. Its name says what it starts.
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./leadStart.module.css";
import { StartArrow } from "./StartArrow";

/** On the card itself. */
export const BIG = styles.big;
/** Beside its name: about how long, or how far they got. */
export const TIME = styles.time;

export function LeadStart({
  label,
  onStart,
  children = "Start",
}: {
  label: string;
  onStart: () => void;
  children?: string;
}) {
  return (
    <button
      type="button"
      className={`${kit.go} ${kit.start} ${styles.start}`}
      aria-label={label}
      onClick={onStart}
    >
      {children}
      <StartArrow />
    </button>
  );
}
