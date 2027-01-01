"use client";
// Runs a school action from a button. Its words when it works are the caller's to show, beside the button or
// at the foot of the page (Told.tsx).
// The page comes back new with the action's own answer (each one ends in revalidatePath), so nothing
// is read twice.
// When it fails, the reason is written beside what was pressed (`Problem`), never in a pop-up.
import { useRef, useState, useTransition } from "react";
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
  // the second tap of a double tap comes before the page knows of the first. Once the answer is here the next press
  // is taken, though the page may still be loading what changed (`pending`): it waits its turn, and shows that
  const busy = useRef(false);
  const run: Act["run"] = (fn, after) => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    start(async () => {
      let r: Result;
      try {
        r = await fn();
      } catch (e) {
        // a redirect (to Stripe) is thrown by design; let it through
        if (e && typeof e === "object" && "digest" in e) {
          busy.current = false;
          throw e;
        }
        r = { ok: false, message: "That did not go through. Try again." };
      }
      setProblem(r.ok ? null : r.message);
      after?.(r);
      busy.current = false;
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
