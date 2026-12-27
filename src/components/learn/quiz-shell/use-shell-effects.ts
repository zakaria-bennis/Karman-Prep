"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShellMotion } from "./motion";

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

/** How long the calculator takes to slide away: its dock's drop (CalculatorScope.tsx). */
export const CALCULATOR_AWAY_MS = 280;

/** The calculator makes way for an explanation (founder, 2026-12-26: the question, the calculator
 *  and the explanation side by side are too crowded, so it is only ever two). When a question's
 *  explanation opens while the calculator is out, right answer or wrong, the calculator slides
 *  away first (`putAway`) and the explanation comes in once it has gone; with no calculator out
 *  it comes in at once. Answers whether the explanation may be shown yet. */
export function useExplanationTurn(
  qid: string | undefined,
  explained: boolean,
  calculatorOpen: boolean,
  putAway: () => void
): boolean {
  const { reduced } = useShellMotion();
  // the question and whether it was explained, as last drawn: an explanation opens when this turns
  const [last, setLast] = useState({ qid, explained });
  // the question whose explanation waits for the calculator to go
  const [waiting, setWaiting] = useState<string | null>(null);
  if (last.qid !== qid || last.explained !== explained) {
    setLast({ qid, explained });
    // settled while drawing, so the explanation is never drawn for a moment and then taken back
    setWaiting(qid && explained && calculatorOpen ? qid : null);
  }
  useEffect(() => {
    if (!waiting) return;
    putAway();
    const gone = window.setTimeout(() => setWaiting(null), reduced ? 0 : CALCULATOR_AWAY_MS);
    return () => window.clearTimeout(gone);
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
