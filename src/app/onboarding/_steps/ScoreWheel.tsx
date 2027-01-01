"use client";

// A score on a wheel (founder, 2026-11-25: a scroller, not a text box and a slider). Scores step by 10
// from `min` to 1600, the higher ones above; the one in the middle is the answer. With nothing chosen yet
// it rests on `start`.
//
// It scrolls like any list: with the mouse wheel, the trackpad or a finger, and it settles on a score. A press
// on a score picks it, and the arrow keys and typed digits work too (founder, 2026-12-28).
// Styles: app/onboarding/intake.css, which sets the height of a row for each screen.
import { useEffect, useLayoutEffect, useRef } from "react";

const TOP = 1600;
/** Digits typed with no longer pause than this are one score. */
const TYPING_MS = 1200;

export function ScoreWheel({
  label,
  value,
  onChange,
  min = 400,
  start = 1000,
  off = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** The lowest score on the wheel: a goal never sits below the score already given. */
  min?: number;
  start?: number;
  /** Greyed out, when "No SAT yet" is ticked. */
  off?: boolean;
}) {
  const wheel = useRef<HTMLDivElement>(null);
  const count = (TOP - min) / 10 + 1;
  const n = Math.min(TOP, Math.max(min, Math.round((Number(value) || start) / 10) * 10));
  const row = (TOP - n) / 10;
  const now = useRef(row);
  now.current = row;

  /** How tall one score is, as the page draws it on this screen. */
  const tall = () => (wheel.current?.firstElementChild as HTMLElement | null)?.offsetHeight || 1;

  // the wheel always holds a real score, so the form never has to ask for one again
  useEffect(() => {
    if (!off && value !== String(n)) onChange(String(n));
  }, [off, value, n, onChange]);

  // keep the wheel on the score when it is set from outside (first paint, or a new lowest score). A score the
  // wheel itself just passed is left alone: moving it then would stop a swipe or a smooth turn halfway
  const passed = useRef(-1);
  useLayoutEffect(() => {
    const el = wheel.current;
    if (el && passed.current !== row && Math.round(el.scrollTop / tall()) !== row)
      el.scrollTop = row * tall();
  }, [row, count]);

  // a turned phone or a resized window changes the rows' height: the score in the middle stays there
  useEffect(() => {
    const el = wheel.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sized = new ResizeObserver(() => void (el.scrollTop = now.current * tall()));
    sized.observe(el);
    return () => sized.disconnect();
  }, []);

  // where a press or a typed score is sending the wheel, until it is there: that score is the answer at once. It
  // used to be read off the turning wheel, so Enter straight after the last digit kept whatever was passing by
  const going = useRef<number | null>(null);
  const turnTo = (to: number, smooth = true) => {
    const next = Math.min(count - 1, Math.max(0, to));
    going.current = passed.current = next;
    if (next !== now.current) onChange(String(TOP - next * 10));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    wheel.current?.scrollTo({ top: next * tall(), behavior: smooth && !still ? "smooth" : "auto" });
  };

  const typed = useRef({ digits: "", at: 0 });
  const keys: Record<string, number> = {
    ArrowUp: row - 1,
    ArrowDown: row + 1,
    PageUp: row - 10,
    PageDown: row + 10,
    Home: count - 1,
    End: 0,
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key in keys) {
      e.preventDefault();
      return turnTo(keys[e.key], false);
    }
    if (!/^\d$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = typed.current;
    t.digits = (Date.now() - t.at > TYPING_MS ? "" : t.digits) + e.key;
    t.at = Date.now();
    const score = Number(t.digits);
    // a number the wheel does not have goes to its nearest end, once no further digit could make it one it has
    const whole =
      score >= min || t.digits.length >= 4 || (t.digits.length === 3 && score > TOP / 10);
    if (whole) turnTo(Math.round((TOP - Math.min(TOP, Math.max(min, score))) / 10));
    if (t.digits.length >= 4) t.digits = "";
  };

  return (
    <div className="ob-wheel" data-off={off || undefined}>
      <div
        ref={wheel}
        role="spinbutton"
        tabIndex={off ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={TOP}
        aria-valuenow={n}
        aria-disabled={off || undefined}
        // a hand on the wheel takes over from wherever it was going
        onWheel={() => void (going.current = null)}
        onTouchStart={() => void (going.current = null)}
        onPointerDown={() => void (going.current = null)}
        onScroll={(e) => {
          const at = Math.min(
            count - 1,
            Math.max(0, Math.round(e.currentTarget.scrollTop / tall()))
          );
          if (going.current !== null && at !== going.current) return;
          going.current = null;
          passed.current = at;
          const score = TOP - passed.current * 10;
          if (!off && score !== n) onChange(String(score));
        }}
        onKeyDown={onKey}
      >
        {Array.from({ length: count }, (_, i) => (
          <button
            type="button"
            tabIndex={-1}
            key={i}
            data-near={Math.min(2, Math.abs(i - row))}
            aria-hidden={i !== row || undefined}
            onClick={() => {
              turnTo(i);
              // the cursor is the wheel's: left on this score, Enter after a typed one pressed this one again
              wheel.current?.focus({ preventScroll: true });
            }}
          >
            {TOP - i * 10}
          </button>
        ))}
      </div>
    </div>
  );
}
