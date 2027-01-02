"use client";

// The admin's "Generated" mark on a question, with a Report button that pulls a bad one out of every
// pool (founder, 2026-11-22 round 2). Render it only for ids that generatedMarks() returned: that
// server action answers only an admin, so a student never gets an id to mark.
import { useRef, useState, useTransition } from "react";
import { putBackGenerated, reportGenerated } from "@/app/admin/generated/actions";
import { useDraft } from "@/app/admin/_portal/draft";
import type { PulledOut } from "@/lib/generator/admin";
import styles from "./GeneratedMark.module.css";

export default function GeneratedMark({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  // what he typed is there when he comes back to this question
  const { words: reason, change: setReason, reset } = useDraft(`pull:${questionId}`);
  const [state, setState] = useState<"idle" | "done" | string>("idle");
  const [pending, start] = useTransition();
  const [undo, setUndo] = useState<PulledOut | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // the box takes the keyboard as it opens; closed, or pulled, the keyboard goes back to what took its place
  const shut = useRef(false);
  const land = (el: HTMLElement | null) => {
    if (!el || !shut.current) return;
    shut.current = false;
    el.focus();
  };
  const close = () => {
    shut.current = true;
    setOpen(false);
  };

  if (state === "done")
    return (
      <span className={styles.wrap}>
        <span className={styles.mark} role="status" tabIndex={-1} ref={land}>
          Pulled out. No student gets it. It is on Reports.
        </span>
        {undo && (
          <button
            type="button"
            className={styles.report}
            disabled={pending}
            onClick={() =>
              start(async () => {
                setProblem(null);
                const back = await putBackGenerated({ questionId, undo }).catch(() => ({
                  ok: false as const,
                  error: "It could not be put back.",
                }));
                if (!back.ok) return setProblem(back.error);
                shut.current = true;
                setOpen(false);
                setState("idle");
              })
            }
          >
            Undo
          </button>
        )}
        {problem && (
          <span className={styles.error} role="alert">
            {problem}
          </span>
        )}
      </span>
    );

  return (
    <span className={styles.wrap}>
      <span className={styles.mark}>Generated</span>
      {!open ? (
        <button
          type="button"
          className={styles.report}
          ref={land}
          onClick={() => {
            setState("idle");
            setOpen(true);
          }}
        >
          Report
        </button>
      ) : (
        <form
          className={styles.form}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation(); // it closes the box, not the screen behind it
            close();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await reportGenerated({ questionId, reason });
              if (result.ok) reset();
              shut.current = result.ok;
              setUndo((result.ok && result.undo) || null);
              setState(result.ok ? "done" : result.error);
            });
          }}
        >
          <label className={styles.label}>
            What is wrong?
            <input
              className={styles.input}
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              autoFocus
            />
          </label>
          <button type="submit" className={styles.pull} disabled={pending || !reason.trim()}>
            {pending ? "Pulling it out" : "Pull it out"}
          </button>
          <button type="button" className={styles.report} onClick={close}>
            Cancel
          </button>
          {state !== "idle" && (
            <span className={styles.error} role="alert">
              {state}
            </span>
          )}
        </form>
      )}
    </span>
  );
}
