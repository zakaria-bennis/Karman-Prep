"use client";
// What an empty Mistake Log says, and the one thing to do about it (founder's list, item 57, 2026-12-23: "Start
// Daily 10", or "Bookmark one from your last set"). Before, it was words with no button.
//   the menus left nothing   "Show everything"
//   no bookmarks yet         the questions of the last sitting, to bookmark one
//   nothing missed yet       "Start Daily 10", until today's is done. On a phone it stands at the log's foot, under
//                            the thumb, where the Fix button is once there is something to fix (MistakeLog.tsx)
import type { ReactNode } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import type { Session } from "./mistakeLogData";
import styles from "./mistakeLog.module.css";
import fix from "./mistakeLogFix.module.css";
import { StartArrow } from "./StartArrow";

export function LogEmpty({
  lens,
  sifted,
  last,
  earlier,
  onEverything,
  onLast,
  children,
}: {
  lens: "To fix" | "Sessions" | "Bookmarks";
  /** The three menus are what left it empty. */
  sifted: boolean;
  /** The newest sitting, when there is one. */
  last?: Session;
  /** There is earlier work, not sent yet: it is not said that there is nothing. */
  earlier?: boolean;
  onEverything: () => void;
  /** Opens the newest sitting's questions. */
  onLast: () => void;
  /** The button that starts the Daily 10, where it stands under the words. */
  children?: ReactNode;
}) {
  const words = earlier
    ? "Nothing in your latest work"
    : sifted
      ? "Nothing here"
      : lens === "Bookmarks"
        ? "No bookmarks yet"
        : lens === "To fix"
          ? "No mistakes yet"
          : "Nothing yet";
  return (
    <div className={styles.none}>
      <h2>{words}</h2>
      {sifted ? (
        <button type="button" className={`${kit.quiet} ${styles.more}`} onClick={onEverything}>
          Show everything
        </button>
      ) : (
        <>
          {lens === "Bookmarks" && !earlier && <p>Bookmark a question to keep it here.</p>}
          {lens === "Bookmarks" && last && (
            <button type="button" className={`${kit.quiet} ${styles.more}`} onClick={onLast}>
              Bookmark one from your last {last.mode === "exam" ? "exam" : "set"}
            </button>
          )}
          {children}
        </>
      )}
    </div>
  );
}

export function StartDaily({
  foot,
  onStart,
}: {
  foot?: boolean;
  onStart: (from: Element) => void;
}) {
  return (
    <div className={fix.fix} data-foot={foot || undefined}>
      <button
        type="button"
        className={`${kit.go} ${kit.start}`}
        onClick={(e) => onStart(e.currentTarget)}
      >
        Start Daily 10
        <StartArrow />
      </button>
    </div>
  );
}
