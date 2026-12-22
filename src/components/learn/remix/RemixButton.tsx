"use client";
// "Try one like it", under the explanation of a question the student missed (founder, 2026-12-22): Karman
// writes a new one that tests the same thing. While it is being written a line writes itself in the button
// and the student goes on; it is there when they come back.
import { useStill } from "@/lib/painting/useStill";
import { askRemix, useRemix } from "./remix-ask";
import styles from "./remix.module.css";

/** A line being written, over and over: what is happening, and not a spinner. */
function Writing({ still }: { still: boolean }) {
  return (
    <svg
      className={styles.writing}
      data-still={still || undefined}
      viewBox="0 0 44 20"
      width="44"
      height="20"
      aria-hidden="true"
    >
      <path d="M3 13c3-8 6-8 6-2s3 5 5-1 5-5 5 0 3 5 5 0 5-5 5 0 3 4 6 0 4-2 6-1" pathLength={1} />
    </svg>
  );
}

export function RemixButton({
  runId,
  questionId,
  onOpen,
}: {
  runId: string;
  questionId: string;
  /** Opens it over what is on screen. */
  onOpen(remixId: string, from: Element | null): void;
}) {
  const state = useRemix(questionId);
  const still = useStill();
  const busy = state.at === "asking" || state.at === "writing";
  if (state.at === "limit")
    return <p className={styles.note}>That&rsquo;s today&rsquo;s last new one.</p>;
  return (
    <div className={styles.row} aria-live="polite">
      <button
        type="button"
        className={styles.button}
        data-ready={state.at === "ready" || undefined}
        aria-busy={busy || undefined}
        onClick={(e) => {
          const from = e.currentTarget;
          if (busy) return;
          if (state.at === "ready") onOpen(state.remixId, from);
          else void askRemix(runId, questionId, (id) => onOpen(id, from.isConnected ? from : null));
        }}
      >
        {state.at === "writing" ? (
          <>
            <Writing still={still} />
            Writing you a new one
          </>
        ) : state.at === "ready" ? (
          "Your new question"
        ) : state.at === "error" ? (
          "That didn’t work. Try again"
        ) : state.at === "idle" && state.again ? (
          "Another one like it"
        ) : (
          "Try one like it"
        )}
      </button>
      {state.at === "writing" && (
        <p className={styles.note}>Keep going. It waits here, and in your mistakes.</p>
      )}
    </div>
  );
}
