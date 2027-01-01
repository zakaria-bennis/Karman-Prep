"use client";

/* For a student who tapped "I'm a parent" by mistake: their new account becomes a student's (back-to-student.ts). */
import { useState, useTransition } from "react";
import { forgetKept } from "@/app/onboarding/_steps/kept";
import { startStudentAccountAction } from "@/app/onboarding/parent-action";

export function ImTheStudent({ next, className }: { next: string; className: string }) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className={className}
        aria-busy={busy || undefined}
        onClick={() =>
          !busy &&
          start(async () => {
            const r = await startStudentAccountAction().catch(() => ({
              error: "That didn't go through. Try again in a minute.",
            }));
            if ("error" in r) return setProblem(r.error);
            try {
              forgetKept();
            } catch {
              // storage refused: nothing was kept
            }
            window.location.assign(next);
          })
        }
      >
        I&rsquo;m the student
      </button>
      {problem && <p role="alert">{problem}</p>}
    </>
  );
}
