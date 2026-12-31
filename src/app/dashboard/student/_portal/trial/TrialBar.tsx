"use client";

// The trial bar (founder, 2026-12-20): one quiet line across the top of every portal screen for a
// student on the free plan, with one button that opens the free-trial offer (TrialOffer.tsx). A student
// whose Cohort seat has not opened yet reads the day it does here (founder, 2026-12-28).
import Link from "next/link";
import { settingsHref } from "@/lib/portal/settings-rules";
import styles from "./trial.module.css";
import { openTrialOffer } from "./offerStore";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import { OVERDUE, PRO_WORDS, TRIAL_WORDS as W } from "./words";

export default function TrialBar({
  cohortOpens,
  hadPlan,
  overdue,
  sells = true,
}: {
  cohortOpens?: { at: string | null; full?: true };
  /** They have had a plan before, so there is no free trial to offer (start-checkout.ts). */
  hadPlan?: boolean;
  /** Their Pro is off until its failed payment is paid: the way to pay it, never Pro again. */
  overdue?: boolean;
  /** Not to a student in a school's class: they only read when their own seat opens. */
  sells?: boolean;
}) {
  if (overdue)
    return (
      <aside className={styles.bar} aria-label={OVERDUE.title} data-long>
        <p>{OVERDUE.bar}</p>
        <Link href={settingsHref("plan")}>{OVERDUE.go}</Link>
      </aside>
    );
  const say = hadPlan ? PRO_WORDS : W;
  return (
    <aside className={styles.bar} aria-label={say.title} data-long={cohortOpens ? "" : undefined}>
      <p>
        {cohortOpens ? `${seatWaitsLine(cohortOpens)}${sells ? ` ${W.barWaiting}` : ""}` : say.bar}
      </p>
      {sells && (
        <button type="button" onClick={() => openTrialOffer("bar")}>
          {say.barGo}
        </button>
      )}
    </aside>
  );
}
