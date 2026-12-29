// The picture that says what sort of work a piece of Homework is: a skill, cards, a trial, a lesson, a
// review or a strategy quiz; and, where a tutor sees what was missed, the Daily 10, the
// Challenge, Endless, the level check and a full-length exam. On its own so the school portal draws the same
// picture without the rest of Homework.
import type { Sort } from "./homeworkData";
import styles from "./homework.module.css";

/** A small picture for each sort of work, so its name need not be written. */
export function SortIcon({
  sort,
}: {
  sort: Sort | "daily" | "challenge" | "endless" | "exam" | "check";
}) {
  return (
    <svg
      className={styles.sort}
      fill="none"
      stroke="currentColor"
      data-move={sort}
      viewBox="0 0 28 28"
      width="28"
      height="28"
      aria-hidden="true"
    >
      {sort === "skill" && (
        // the four squares of a skill's level
        <>
          <rect x="4" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="4" y="15.500" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="15.500" width="8.500" height="8.500" rx="2.500" />
        </>
      )}
      {sort === "cards" && (
        // two cards, the front one whole and the back one only where it shows
        <>
          <path d="M9.500 6.500V6A2.500 2.500 0 0 1 12 3.500h10.500A2.500 2.500 0 0 1 25 6v9a2.500 2.500 0 0 1-2.500 2.500H22" />
          <g data-part="card">
            <rect x="3" y="10" width="16" height="13.500" rx="2.500" data-fill />
            <path d="M7 14.800h8M7 18.700h4.500" />
          </g>
        </>
      )}
      {sort === "trial" && (
        <>
          <circle cx="14" cy="16" r="9" />
          <path d="M11 3.500h6M14 3.500V7" />
          <path d="M14 16V10.500" data-part="hand" />
        </>
      )}
      {sort === "daily" && (
        // a sun
        <>
          <circle cx="14" cy="14" r="5" data-fill />
          <path d="M14 3.500v2.700M14 21.800v2.700M3.500 14h2.700M21.800 14h2.700M6.600 6.600l1.900 1.900M19.500 19.500l1.900 1.900M6.600 21.400l1.900-1.900M19.500 8.500l1.900-1.900" />
        </>
      )}
      {sort === "challenge" && (
        // a bolt
        <path d="M15.500 3.500L6.500 15.500h6l-1 9 9.500-12.500h-6.500z" data-fill />
      )}
      {sort === "endless" && (
        // a loop with no end
        <path d="M9 9.500c-2.700 0-4.700 2-4.700 4.500s2 4.500 4.700 4.500c4.500 0 5.500-9 10-9 2.700 0 4.700 2 4.700 4.500s-2 4.500-4.700 4.500c-4.500 0-5.500-9-10-9z" />
      )}
      {sort === "exam" && (
        // a paper with another behind it, seen only where it shows
        <>
          <path d="M9.500 4.500h11A2.500 2.500 0 0 1 23 7v12.500" />
          <rect x="5" y="8" width="14" height="16" rx="2.500" data-fill />
          <path d="M8.800 13h6.400M8.800 16.500h6.400M8.800 20h3.500" />
        </>
      )}
      {sort === "check" && (
        // one paper, ticked
        <>
          <rect x="6" y="4" width="16" height="20" rx="2.500" data-fill />
          <path d="M10 14.300l2.900 2.900 5.300-6" />
        </>
      )}
      {sort === "lesson" && (
        // an open book
        <path d="M14 8C11 5.500 7.500 5 4 5.500V21c3.500-.5 7 0 10 2.500C17 21 20.500 20.500 24 21V5.500C20.500 5 17 5.500 14 8ZM14 8v15.500" />
      )}
      {sort === "review" && (
        // an arrow that goes round and comes back
        <path d="M6 9.500A10 10 0 1 1 4 14M5.500 4v5.500H11" />
      )}
      {sort === "strategy" && (
        <>
          {/* a compass, for a strategy quiz: marks round its edge for the eight directions (the four
              main ones longer) */}
          <circle cx="14" cy="14" r="11" />
          <path d="M14 3v3M14 22v3M3 14h3M22 14h3" />
          <path
            d="M6.200 6.200l1.300 1.300M21.800 6.200l-1.300 1.300M6.200 21.800l1.300-1.300M21.800 21.800l-1.300-1.300"
            strokeWidth="1.200"
          />
          {/* the needle: two arrowheads joined at the middle, red toward north, blue toward south */}
          <g data-part="needle">
            <g transform="rotate(28 14 14)" stroke="none">
              <path d="M14 5.500L16.800 14H11.200Z" fill="#ff5a4f" />
              <path d="M14 22.500L11.200 14H16.800Z" fill="#4f9dff" />
            </g>
          </g>
        </>
      )}
    </svg>
  );
}
