"use client";
// "Try one like it", under the explanation of a question the student missed (founder, 2026-12-22): Karman
// writes a new one that tests the same thing. While it is being written its card keeps turning and the
// student goes on; it is there when they come back.
import { AgainButton } from "./AgainButton";
import { askRemix, useRemix } from "./remix-ask";
import styles from "./remix.module.css";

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
  if (state.at === "limit")
    return <p className={styles.note}>That&rsquo;s today&rsquo;s last new one.</p>;
  return (
    <AgainButton
      state={
        state.at === "asking"
          ? "busy"
          : state.at === "idle"
            ? state.again
              ? "again"
              : "idle"
            : state.at
      }
      onPress={(from) => {
        if (state.at === "ready") onOpen(state.remixId, from);
        else void askRemix(runId, questionId, (id) => onOpen(id, from.isConnected ? from : null));
      }}
    />
  );
}
