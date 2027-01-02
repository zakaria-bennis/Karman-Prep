"use client";

// A press that cannot be taken back once it is saved (a score report marked fake emails the student) waits a moment,
// with Undo beside it. Leaving the row or the page inside the admin saves it at once; closing or
// reloading the tab saves nothing, so the browser asks first, and the row is still there the next time.
import { useEffect, useRef, useState } from "react";
import { kit } from "@/components/portal-kit/kit";
import { DOUBLE_MS } from "./client";
import op from "./opens.module.css";

export const HOLD_MS = 7000;

/** `left` says the row is gone already, so what became of it has to be said somewhere else (late.tsx). */
export function useHeld<T>(save: (v: T, left: boolean) => void) {
  const [held, setHeld] = useState<T | null>(null);
  const now = useRef({ held, save });
  useEffect(() => {
    now.current = { held, save };
  });
  useEffect(() => {
    if (held === null) return;
    const t = window.setTimeout(() => {
      setHeld(null);
      // a row that leaves in the same draw must not save it a second time
      now.current.held = null;
      now.current.save(held, false);
    }, HOLD_MS);
    return () => window.clearTimeout(t);
  }, [held]);
  useEffect(() => {
    if (held === null) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [held]);
  useEffect(
    () => () => {
      const { held: left, save: last } = now.current;
      if (left !== null) last(left, true);
    },
    []
  );
  return { held, hold: setHeld, undo: () => setHeld(null) };
}

export function Held({ words, onUndo }: { words: string; onUndo: () => void }) {
  const since = useRef(0);
  useEffect(() => {
    since.current = Date.now();
  }, []);
  return (
    <span className={op.held} role="status">
      <span>{words}</span>
      <button
        type="button"
        className={kit.quiet}
        autoFocus
        onClick={(e) => {
          if (Date.now() - since.current < DOUBLE_MS) return;
          // the buttons come back in its place: the keyboard goes on from the first of them
          const place = e.currentTarget.parentElement?.parentElement;
          onUndo();
          requestAnimationFrame(() =>
            place?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true })
          );
        }}
      >
        Undo
      </button>
    </span>
  );
}
