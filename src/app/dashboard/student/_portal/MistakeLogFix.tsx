"use client";
// The Mistake Log's one main button (founder's list, item 56, 2026-12-23), on top of the log on a computer and at
// its foot on a phone ("move it down below where their thumb is", founder, 2026-12-24). It never lies over the
// list: the list ends above it. How many are left and how many are fixed stand beside it, in the bars' own colors. It starts a review of the
// mistakes still to put right, at most ten at a time, the newest first. On Sessions and Bookmarks it counts what the three
// menus leave, so "Math" gives the Math ones. With none left it says so. A mistake put right since carries a check
// (`Fixed` in MistakeLogViews.tsx). The server decides again what is still missed (play/server/play-runs.ts).
import kit from "@/components/portal-kit/kit.module.css";
import { QUESTIONS, reviewMinutes } from "@/lib/study-plan/minutes";
import styles from "./mistakeLogFix.module.css";
import { StartArrow } from "./StartArrow";

export function FixMistakes({
  left,
  fixed,
  locked,
  foot,
  onFix,
}: {
  /** The questions still to put right, newest miss first. */
  left: readonly string[];
  /** How many have been put right. */
  fixed: number;
  /** Free's questions are used up: a review asks some, so it is not offered (as on Today). */
  locked: boolean;
  /** At the log's foot: a phone. */
  foot?: boolean;
  onFix: (questionIds: string[], from: Element) => void;
}) {
  if (!left.length)
    return fixed ? (
      <p className={styles.done} data-foot={foot || undefined}>
        <Check />
        {fixed === 1
          ? "Your mistake is fixed"
          : `All ${fixed.toLocaleString("en-US")} mistakes fixed`}
      </p>
    ) : null;
  const key = (
    <p className={styles.key}>
      <span>
        <i data-is="left" />
        <b>{left.length.toLocaleString("en-US")}</b> to fix
      </span>
      <span>
        <i data-is="fixed" />
        <b>{fixed.toLocaleString("en-US")}</b> fixed
      </span>
    </p>
  );
  if (locked)
    return (
      <div className={styles.fix} data-foot={foot || undefined}>
        {key}
      </div>
    );
  const now = left.slice(0, QUESTIONS.review);
  const what = `Fix ${now.length} ${now.length === 1 ? "mistake" : "mistakes"}`;
  const minutes = reviewMinutes(now.length);
  return (
    <div className={styles.fix} data-foot={foot || undefined}>
      {key}
      <button
        type="button"
        className={`${kit.go} ${kit.start}`}
        aria-label={`${what}, about ${minutes} minutes`}
        onClick={(e) => onFix(now, e.currentTarget)}
      >
        {what}
        <small>{minutes} min</small>
        <StartArrow />
      </button>
    </div>
  );
}

export const Check = ({ size = 20 }: { size?: number }) => (
  <svg className={styles.check} viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
    <circle cx="10" cy="10" r="9" />
    <path d="M6 10.300l2.700 2.700L14 7.500" />
  </svg>
);

/** Beside a mistake that was answered right since. */
export const Fixed = () => <span className={styles.fixed}>Fixed</span>;
