"use client";

// The trial bar (founder, 2026-12-20): one quiet line across the top of every portal screen for a
// student on the free plan, with one button that opens the free-trial offer (TrialOffer.tsx).
import styles from "./trial.module.css";
import { openTrialOffer } from "./offerStore";
import { TRIAL_WORDS as W } from "./words";

export default function TrialBar() {
  return (
    <aside className={styles.bar} aria-label={W.title}>
      <p>{W.bar}</p>
      <button type="button" onClick={() => openTrialOffer("bar")}>
        {W.barGo}
      </button>
    </aside>
  );
}
