"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DOCK_DROP_MS } from "@/components/calculator/CalculatorScope";

/** How long Next waits after a miss graded in front of the student. */
export const NEXT_HOLD_MS = 3000;

/** How far down the screen the top bars reach. A phone's calculator opens under them, and the
 *  bars change height (they squeeze while the calculator is open), so this is measured as they
 *  do. The shell hangs `header` on its top bar group. */
export function useBarHeight() {
  const header = useRef<HTMLDivElement>(null);
  const [barH, setBarH] = useState(64);
  useLayoutEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const measure = () => setBarH(Math.round(bar.getBoundingClientRect().bottom));
    measure();
    if (typeof ResizeObserver !== "function") return;
    const seen = new ResizeObserver(measure);
    seen.observe(bar);
    return () => seen.disconnect();
  }, []);
  return { header, barH };
}

/** A miss graded in front of the student (not one opened again later) holds Next for three
 *  seconds while the button fills, a nudge toward the explanation (founder, 2026-11-17). */
export function useMissHold(qid: string | undefined, graded: boolean, missed: boolean): boolean {
  // the questions that have been on screen and not yet graded: only a miss on one of these holds
  const [open] = useState(() => new Set<string>());
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    if (!qid) return;
    if (!missed) {
      if (graded) open.delete(qid);
      else open.add(qid);
      return;
    }
    // a question first shown already missed never holds Next
    if (!open.delete(qid)) return;
    setHeld(qid);
    const done = window.setTimeout(() => setHeld(null), NEXT_HOLD_MS);
    return () => window.clearTimeout(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qid, missed]);
  return !!qid && held === qid;
}

/** The calculator docked at the side of a wide screen, while it is on screen. */
const DOCKED = '[data-quiz-shell] [data-calculator-window][data-mode="docked"]:not([hidden])';

/** The explanation and the calculator never share the screen as it opens (founder, 2026-12-26:
 *  three things side by side are too crowded, "I want it to just be the 2"). When a question's
 *  explanation is due while the calculator is open, the calculator closes first, as its own
 *  button closes it, and the explanation comes in once the calculator's slide away is over. With
 *  motion off, or a calculator that closes without a slide (floating, or full screen on a phone),
 *  there is nothing to wait for. Closing keeps what the student typed, and a calculator they open
 *  again themselves stays. Returns whether the explanation may be on screen. */
export function useExplanationTurn(o: {
  qid: string | undefined;
  /** The question on screen has an explanation to show. */
  explained: boolean;
  calculatorOpen: boolean;
  reduced: boolean;
  closeCalculator(): void;
}): boolean {
  const { qid, explained } = o;
  // What the render before this one showed: an explanation is due when it was not there, on this
  // question, a render ago. Noted while rendering, so the explanation never shows for a frame
  // beside the calculator it is waiting for.
  const [seen, setSeen] = useState({ qid, explained });
  const [waiting, setWaiting] = useState<string | null>(null);
  if (seen.qid !== qid || seen.explained !== explained) {
    setSeen({ qid, explained });
    if (qid && explained && o.calculatorOpen) setWaiting(qid);
  }
  useEffect(() => {
    if (!waiting) return;
    const slides = !o.reduced && document.querySelector(DOCKED) !== null;
    o.closeCalculator();
    if (!slides) return setWaiting(null);
    const done = window.setTimeout(() => setWaiting(null), DOCK_DROP_MS);
    return () => window.clearTimeout(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);
  return explained && waiting !== qid;
}

/** Escape puts the tools away (menus and dialogs handle their own Escape first). Typing in the
 *  calculator keeps its keys to itself, so Escape from inside it is caught on the way down
 *  (founder, 2026-11-17: Escape or the Calculator button closes it). */
export function useEscape(o: {
  active: boolean;
  calculatorOpen: boolean;
  blocked: boolean;
  putAway(): void;
  closeCalculator(): void;
}) {
  useEffect(() => {
    if (!o.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || o.blocked) return;
      o.putAway();
    };
    const fromCalculator = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !o.calculatorOpen || o.blocked) return;
      const inside = e
        .composedPath()
        .some((n) => n instanceof Element && n.hasAttribute("data-calculator-window"));
      if (inside) o.closeCalculator();
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("keydown", fromCalculator, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", fromCalculator, true);
    };
  });
}

/** A line shown for a while and then taken away. */
export function useNotice(ms: number) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => setText(null), ms);
    return () => clearTimeout(t);
  }, [text, ms]);
  return [text, setText] as const;
}
