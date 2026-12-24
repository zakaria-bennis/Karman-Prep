"use client";
// The round Start of the day's first card (HomeworkList.tsx). It carries an arrow, and pressing anywhere on the card
// presses it; its name says what it starts.
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./leadStart.module.css";

/** On the card itself. */
export const BIG = styles.big;
/** Beside its name: about how long, or how far they got. */
export const TIME = styles.time;

export function LeadStart({ label, onStart }: { label: string; onStart: () => void }) {
  return (
    <button
      type="button"
      className={`${kit.go} ${styles.start}`}
      aria-label={label}
      onClick={onStart}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 12h14M12.500 5.500L19 12l-6.500 6.500" />
      </svg>
    </button>
  );
}
