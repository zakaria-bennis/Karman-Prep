"use client";

// The way in for a new Cohort or Private student (founder, 2026-11-28), right after the welcome: the
// score report of a real SAT, or the placement exam with its due day (EntryStep). It comes back on
// each visit until one of them is in; "Later" puts it away until the next visit. Once a report is
// received, "Continue" opens the portal. The world dims behind one piece of glass, like the welcome.
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import EntryStep from "@/components/score-report/EntryStep";
import { SCORE_REPORT } from "@/lib/score-reports/copy";
import type { EntryState } from "@/lib/score-reports/rules";
import { calm } from "./homeworkMotion";
import styles from "./welcome.module.css";

const W = SCORE_REPORT.entry;
const AWAY = "kp-entry-later";

/** Put away for this visit (the tab), so the student is not asked twice in one sitting. */
export function entryPutAway(): boolean {
  try {
    return sessionStorage.getItem(AWAY) === "1";
  } catch {
    return false;
  }
}

/** Whether the way in is asked now: a taught plan with neither a report nor the placement exam in,
 *  and not put away this visit. Read once the page is in the browser (the tab keeps "Later"). */
export function useEntryAsk(entry: EntryState | null): [boolean, () => void] {
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(!!entry && !entry.done && !entryPutAway()), [entry]);
  return [asking, () => setAsking(false)];
}

export default function Entry({ entry, onDone }: { entry: EntryState; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [received, setReceived] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el || calm()) return;
    const tl = gsap
      .timeline()
      .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 })
      .fromTo(
        el.querySelector("section"),
        { y: 22, opacity: 0, scale: 0.96 },
        { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: "back.out(1.6)" },
        "<0.05"
      );
    return () => {
      tl.kill();
    };
  }, []);

  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && later();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  });

  const later = () => {
    try {
      sessionStorage.setItem(AWAY, "1");
    } catch {
      // a private window may refuse storage: it simply asks again next time
    }
    onDone();
  };

  return (
    <div className={styles.veil} ref={root}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-label={W.reportTitle}>
        <EntryStep
          hasScore={entry.hasScore}
          due={entry.placementDue}
          placementOpen={entry.placementOpen}
          onReceived={() => setReceived(true)}
        />
        {received ? (
          <button type="button" className={styles.go} onClick={onDone}>
            {W.done}
          </button>
        ) : (
          <button type="button" className={styles.later} onClick={later}>
            {W.later}
          </button>
        )}
      </section>
    </div>
  );
}
