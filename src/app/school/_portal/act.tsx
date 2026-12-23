"use client";
// Runs a school action from a button. It says nothing when it works: the button and the page show it.
// The page comes back new with the action's own answer (each one ends in revalidatePath), so nothing
// is read twice.
// When it fails, the reason is written beside what was pressed (`Problem`), never in a pop-up.
import { useState, useTransition } from "react";
import type { Result } from "../actions";
import s from "./school.module.css";

export interface Act {
  run: (fn: () => Promise<Result>, after?: (r: Result) => void) => void;
  pending: boolean;
  problem: string | null;
  /** Opened again: what went wrong last time is not said about this one. */
  clear: () => void;
}

export function useAct(): Act {
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const run: Act["run"] = (fn, after) => {
    if (pending) return;
    setProblem(null);
    start(async () => {
      let r: Result;
      try {
        r = await fn();
      } catch (e) {
        // a redirect (to Stripe) is thrown by design; let it through
        if (e && typeof e === "object" && "digest" in e) throw e;
        r = { ok: false, message: "That did not go through. Try again." };
      }
      setProblem(r.ok ? null : r.message);
      after?.(r);
    });
  };
  return { run, pending, problem, clear: () => setProblem(null) };
}

/** Why the last press did not work, or nothing. */
export function Problem({ of }: { of: Pick<Act, "problem"> }) {
  return of.problem ? (
    <p className={s.problem} role="alert">
      {of.problem}
    </p>
  ) : null;
}
