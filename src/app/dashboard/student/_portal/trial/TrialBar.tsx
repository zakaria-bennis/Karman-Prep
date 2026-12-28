"use client";

// The trial bar (founder, 2026-12-20): one quiet line across the top of every portal screen for a
// student on the free plan, with one button that opens the free-trial offer (TrialOffer.tsx). A student
// whose Cohort seat has not opened yet reads the day it does here (founder, 2026-12-28).
import styles from "./trial.module.css";
import { openTrialOffer } from "./offerStore";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import { TRIAL_WORDS as W } from "./words";

export default function TrialBar({ cohortOpens }: { cohortOpens?: { at: string | null } }) {
  return (
    <aside className={styles.bar} aria-label={W.title}>
      <p>{cohortOpens ? `${seatWaitsLine(cohortOpens.at)} ${W.barWaiting}` : W.bar}</p>
      <button type="button" onClick={() => openTrialOffer("bar")}>
        {W.barGo}
      </button>
    </aside>
  );
}
