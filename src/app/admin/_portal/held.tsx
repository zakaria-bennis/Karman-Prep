"use client";

// A press that cannot be taken back once it is saved (a score report marked fake emails the student) waits a moment,
// with Undo beside it. Leaving the row or the page inside the admin saves it at once; closing the tab saves nothing,
// so the row is still there the next time.
import { useEffect, useRef, useState } from "react";
import { kit } from "@/components/portal-kit/kit";
import { op } from "./opens";

export const HOLD_MS = 7000;

export function useHeld<T>(save: (v: T) => void) {
  const [held, setHeld] = useState<T | null>(null);
  const now = useRef({ held, save });
  useEffect(() => {
    now.current = { held, save };
  });
  useEffect(() => {
    if (held === null) return;
    const t = window.setTimeout(() => {
      setHeld(null);
      now.current.save(held);
    }, HOLD_MS);
    return () => window.clearTimeout(t);
  }, [held]);
  useEffect(
    () => () => {
      const { held: left, save: last } = now.current;
      if (left !== null) last(left);
    },
    []
  );
  return { held, hold: setHeld, undo: () => setHeld(null) };
}

export function Held({ words, onUndo }: { words: string; onUndo: () => void }) {
  return (
    <span className={op.held} role="status">
      <span>{words}</span>
      <button type="button" className={kit.quiet} autoFocus onClick={onUndo}>
        Undo
      </button>
    </span>
  );
}
