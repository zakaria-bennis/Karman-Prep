"use client";

// A locked workshop, tapped (founder, 2026-12-31): why it is locked, and the ways to have workshops. For everyone who
// meets one, an outside tutor's students too: the one place in the portal where they are offered a plan
// (locks.ts, givenWords). A school's student never sees it. See pricing leads, with the light of the "Last used"
// badge going round its edge (founder: "that same golden swirl"); Get Pro opens Pro's own card.
import { ROUTES } from "@/components/site/routes";
import { workshopsWords, type Giver } from "@/lib/portal/locks";
import type { PlanId } from "@/lib/plans/catalog";
import { Sheet } from "./Sheet";
import styles from "./trial.module.css";
import own from "./workshops.module.css";

export default function WorkshopsSheet({
  open,
  planId,
  giver,
  onPro,
  onClose,
}: {
  open: boolean;
  planId: PlanId;
  giver: Giver | null;
  onPro: () => void;
  onClose: () => void;
}) {
  const words = workshopsWords(planId, giver);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      titled="workshops-title"
      className={`${styles.note} ${own.sheet}`}
    >
      <button type="button" className={own.close} aria-label="Close" onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <h2 id="workshops-title" className={`${styles.why} ${own.why}`}>
        {words.title}
      </h2>
      <p className={`${styles.say} ${own.say}`}>{words.say}</p>
      <a className={own.lead} href={ROUTES.pricing}>
        See pricing
      </a>
      <div className={own.others}>
        <button type="button" className={styles.later} onClick={onPro}>
          Get Pro
        </button>
        <a className={styles.later} href={ROUTES.program}>
          Check out our programs
        </a>
      </div>
    </Sheet>
  );
}
