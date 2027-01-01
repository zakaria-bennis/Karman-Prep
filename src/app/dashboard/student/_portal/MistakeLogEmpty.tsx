"use client";
// What the Mistake Log's list says when nothing in it fits, and the one thing to do about it: look further back,
// drop the subject and the activity, or, with no bookmark anywhere, open the last sitting to bookmark one.
import kit from "@/components/portal-kit/kit.module.css";
import { SPAN_NAMES, type Session, type Shown, type Span } from "./mistakeLogData";
import styles from "./mistakeLog.module.css";

const WHAT: Record<Shown, string> = {
  "To fix": "mistakes",
  "Missed twice": "mistakes missed twice",
  Bookmarks: "bookmarks",
  Fixed: "fixed mistakes",
  Sessions: "sessions",
};
const WHEN: Record<Span, string> = {
  Day: "today",
  Week: "this week",
  Month: "this month",
  "3 months": "in 3 months",
  Year: "this year",
};
const SEE: Record<Span, string> = {
  Day: "See today",
  Week: "See this week",
  Month: "See this month",
  "3 months": "See 3 months",
  Year: "See this year",
};

export function LogEmpty({
  shown,
  span,
  sifted,
  next,
  last,
  older,
  onSpan,
  onEverything,
  onLast,
}: {
  shown: Shown;
  span: Span;
  /** A subject or an activity is chosen. */
  sifted: boolean;
  /** The nearest longer time that does hold something. */
  next?: Span;
  /** The newest sitting. */
  last?: Session;
  /** Earlier work in this time is not here yet: "Show earlier" is right below, and may hold some. */
  older?: boolean;
  onSpan: (span: Span) => void;
  /** Drops the subject and the activity. */
  onEverything: () => void;
  /** Opens the newest sitting's questions. */
  onLast: () => void;
}) {
  const button = (words: string, go: () => void) => (
    <button type="button" className={`${kit.quiet} ${styles.more}`} onClick={go}>
      {words}
    </button>
  );
  return (
    <div className={styles.none}>
      <h2>
        No {WHAT[shown]} {older ? "in your latest work" : WHEN[span]}
        {/* there may be others: the subject or the activity chosen leaves them out */}
        {sifted && " for what you picked"}
      </h2>
      {next ? button(SEE[next], () => onSpan(next)) : null}
      {sifted
        ? button("Show all subjects and activities", onEverything)
        : next
          ? null
          : shown === "Bookmarks" &&
            last &&
            button(`Bookmark one from your last ${last.mode === "exam" ? "exam" : "set"}`, onLast)}
    </div>
  );
}

/** The nearest time longer than `span` for which `holds` is true. */
export const longer = (span: Span, holds: (span: Span) => boolean): Span | undefined =>
  SPAN_NAMES.slice(SPAN_NAMES.indexOf(span) + 1).find(holds);
