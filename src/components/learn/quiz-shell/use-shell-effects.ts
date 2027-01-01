"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { questionOpen } from "@/lib/analytics/client";
import { speedEndAfterPaint } from "@/lib/analytics/speed";
import { leaveSection, sectionStart } from "@/lib/quiz/workspace";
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

/**
 * When the clock on screen started. The host's server start time wins; otherwise the first start this session
 * (survives reloads). Nothing is recorded while the host is still loading (its attempt key is not real yet).
 * A clock that counts up stands still while the student is away: after Exit, or with the page closed.
 */
export function useStartedAt(
  host: { attemptKey: string; loading?: boolean; startedAtMs?: number },
  countsUp: boolean
): number {
  const { attemptKey, loading, startedAtMs } = host;
  const startedAt = useMemo(
    () => (loading ? Date.now() : (startedAtMs ?? sectionStart(attemptKey))),
    [attemptKey, loading, startedAtMs]
  );
  useEffect(() => {
    if (loading || !countsUp) return;
    const leave = () => leaveSection(attemptKey);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [attemptKey, loading, countsUp]);
  return startedAt;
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

/** Submit, or Enter, pressed two or three times to be sure: the press after the grade must not go on to the
 *  next question before the student has seen whether the answer was right. */
const SEEN_MS = 600;
export function useJustGraded(qid: string | undefined, graded: boolean): boolean {
  const [just, setJust] = useState(false);
  const before = useRef({ qid, graded });
  // before the paint: Next is never there, ready, for a press meant for Submit
  useLayoutEffect(() => {
    const now = graded && before.current.qid === qid && !before.current.graded;
    before.current = { qid, graded };
    setJust(now);
    if (!now) return;
    const done = window.setTimeout(() => setJust(false), SEEN_MS);
    return () => window.clearTimeout(done);
  }, [qid, graded]);
  return just;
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

/** Tells the counting that a question is open, and when the quiz's first one, or the next, is on screen. */
export function useQuestionMarks(id: string | undefined, loading: boolean | undefined) {
  useEffect(() => {
    questionOpen(true);
    return () => questionOpen(false);
  }, []);
  useEffect(() => {
    if (!id || loading) return;
    speedEndAfterPaint("quiz_start");
    speedEndAfterPaint("next_question");
  }, [id, loading]);
}

/** Restored answers (after a reload) are reported to the host once, so it submits what is shown. */
export function useReportRestored(
  attemptKey: string,
  kept: { loadedFor: string | null; workspaces: Record<string, { answer: string | null }> },
  report?: (questionId: string, answer: string | null) => void
) {
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (kept.loadedFor !== attemptKey || reported.current === attemptKey) return;
    reported.current = attemptKey;
    for (const [id, ws] of Object.entries(kept.workspaces)) if (ws.answer) report?.(id, ws.answer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kept.loadedFor, attemptKey]);
}

/** An answer picked by its letter takes the keyboard, so Enter goes on from it and not from the tool used last
 *  (blind test, 2027-01-01: Enter took the bookmark off again and submitted nothing). */
export function focusChoice(letter: string) {
  const at = document.querySelector<HTMLElement>(
    `[data-quiz-shell] :is([data-ink-choice="${letter}"], [data-figure-choice="${letter}"])`
  );
  (at?.matches("[role=radio]") ? at : at?.querySelector<HTMLElement>("[role=radio]"))?.focus();
}
