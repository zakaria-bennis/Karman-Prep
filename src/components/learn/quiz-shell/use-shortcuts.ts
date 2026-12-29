"use client";
import { useEffect, useRef } from "react";
import { ANSWER_BOX_ID } from "@/lib/quiz/answer-box";

export type ShortcutHandlers = {
  /** True when the letter is an answer to choose here. Where it is not, C opens the calculator. */
  pick?(letter: "A" | "B" | "C" | "D"): boolean;
  bookmark?(): void;
  pencil?(): void;
  eraser?(): void;
  undo?(): void;
  redo?(): void;
  back?(): void;
  next?(): void;
  highlight?(): void;
  calculator?(): void;
  reference?(): void;
  /** X: cross out the answer the keyboard is on, or bring it back. */
  crossOut?(): void;
  /** Enter: Submit, or Next once the answer is checked. */
  submit?(): void;
  textSize?(step: 1 | -1): void;
  help?(): void;
};

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

/** Keyboard shortcuts for laptops and iPads with keyboards (spec: Keyboard shortcuts). */
export function useShortcuts(handlers: ShortcutHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      const h = ref.current;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      // the box of a typed answer takes no letters, so C is still the calculator's there
      const inBox = (e.target as HTMLElement | null)?.id === ANSWER_BOX_ID;
      if (typing(e.target) && !(inBox && key === "c" && !mod)) return;
      if (mod && key === "z") {
        e.preventDefault();
        (e.shiftKey ? h.redo : h.undo)?.();
        return;
      }
      if (mod && key === "y") {
        e.preventDefault();
        h.redo?.();
        return;
      }
      if (mod || e.altKey) return;
      const run = (fn?: () => void) => {
        if (!fn) return;
        e.preventDefault();
        fn();
      };
      if (/^[abcd]$/.test(key) && h.pick?.(key.toUpperCase() as "A")) return e.preventDefault();
      if (key === "s") return run(h.bookmark);
      if (key === "p") return run(h.pencil);
      if (key === "e") return run(h.eraser);
      if (key === "h") return run(h.highlight);
      if (key === "c") return run(h.calculator);
      if (key === "r") return run(h.reference);
      if (key === "x") return run(h.crossOut);
      if (e.key === "?") return run(h.help);
      if (e.key === "+" || e.key === "=") return run(h.textSize && (() => h.textSize!(1)));
      if (e.key === "-") return run(h.textSize && (() => h.textSize!(-1)));
      // Enter only when nothing else has focus, so a focused button still does its own job.
      if (e.key === "Enter") {
        const el = document.activeElement;
        if (el && el !== document.body && !(el as HTMLElement).hasAttribute?.("data-quiz-shell"))
          return;
        return run(h.submit);
      }
      // Shift and an arrow grow a selection (the highlighter takes it when Shift is let go): the
      // browser's, never Back or Next.
      if (e.shiftKey && e.key.startsWith("Arrow")) return;
      if (e.key === "ArrowLeft") return run(h.back);
      if (e.key === "ArrowRight") return run(h.next);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
