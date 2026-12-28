"use client";

// A score on a wheel (founder, 2026-11-25: a scroller, not a text box and a slider). Scores step by 10
// from `min` to 1600, the higher ones above; the one in the middle is the answer. With nothing chosen yet
// it rests on `start`.
//
// A finger turns it, as on a phone. A mouse drags it, presses a score, or holds one of its two arrows; the
// arrow keys and typed digits work too. The mouse wheel and the trackpad never turn it: they move the page
// it is on, so nobody has to step around it to scroll (founder, 2026-12-27).
// Styles: app/onboarding/intake.css, which sets the height of a row for each screen.
import { useEffect, useLayoutEffect, useRef, type PointerEvent as Press } from "react";

const TOP = 1600;
/** A drag this short is a press on a score. */
const PRESS_PX = 4;
/** How far a flick carries on, in milliseconds at the speed it was let go. */
const CARRY_MS = 220;
/** A held arrow: the wait before it repeats, and the pace, which picks up after a second. */
const HOLD_MS = 350;
const PACE_MS = 80;
/** Digits typed with no longer pause than this are one score. */
const TYPING_MS = 1200;
/** A browser that counts the mouse wheel in lines (Firefox) means about this many pixels each. */
const LINE_PX = 16;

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

  // keep the wheel on the score when it is set from outside (first paint, or a new lowest score)
  useLayoutEffect(() => {
    const el = wheel.current;
    if (el && Math.round(el.scrollTop / tall()) !== row) el.scrollTop = row * tall();
  }, [row, count]);

  useEffect(() => {
    const el = wheel.current;
    if (!el) return;
    const pass = (e: WheelEvent) => {
      // a trackpad pinch arrives as a wheel with Control: it still zooms the page
      if (e.ctrlKey) return;
      e.preventDefault();
      // at once: the site scrolls smoothly by default, and an ease per wheel tick lags behind the hand
      window.scrollBy({
        top: e.deltaY * (e.deltaMode === 1 ? LINE_PX : 1),
        behavior: "instant",
      });
    };
    el.addEventListener("wheel", pass, { passive: false });
    // a turned phone or a resized window changes the rows' height: the score in the middle stays there
    const sized =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => void (el.scrollTop = now.current * tall()));
    sized?.observe(el);
    return () => {
      el.removeEventListener("wheel", pass);
      sized?.disconnect();
    };
  }, []);

  const turnTo = (to: number, smooth = true) => {
    const next = Math.min(count - 1, Math.max(0, to));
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
    if (score >= min && score <= TOP) turnTo(Math.round((TOP - score) / 10));
    if (t.digits.length >= 4) t.digits = "";
  };

  // the mouse's drag; a finger is left to the browser, whose own scroll it is
  const drag = useRef<{ y: number; top: number; moved: boolean; last: [number, number][] } | null>(
    null
  );
  const dragged = useRef(false);
  const onDown = (e: Press<HTMLDivElement>) => {
    dragged.current = false;
    if (e.pointerType === "touch" || e.button !== 0 || off) return;
    drag.current = {
      y: e.clientY,
      top: e.currentTarget.scrollTop,
      moved: false,
      last: [[e.timeStamp, e.clientY]],
    };
  };
  const onMove = (e: Press<HTMLDivElement>) => {
    const d = drag.current;
    const el = e.currentTarget;
    if (!d) return;
    // let go outside the wheel before the drag had caught the pointer: no "up" ever came
    if (!(e.buttons & 1)) {
      drag.current = null;
      delete el.dataset.drag;
      return;
    }
    if (!d.moved && Math.abs(e.clientY - d.y) < PRESS_PX) return;
    if (!d.moved) {
      d.moved = true;
      dragged.current = true;
      el.setPointerCapture(e.pointerId);
      el.dataset.drag = "";
    }
    el.scrollTop = d.top - (e.clientY - d.y);
    d.last = [...d.last.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientY]];
  };
  const onUp = (e: Press<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const el = e.currentTarget;
    const [t0, y0] = d.last[0];
    const speed = (y0 - e.clientY) / Math.max(1, e.timeStamp - t0);
    const to = Math.round((el.scrollTop + speed * CARRY_MS) / tall());
    delete el.dataset.drag;
    turnTo(to);
  };

  // the two arrows: a press is one step, a hold runs on and picks up pace
  const held = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const letGo = () => clearTimeout(held.current);
  useEffect(() => letGo, []);
  const hold = (by: 1 | -1) => {
    letGo();
    turnTo(now.current + by);
    let times = 0;
    const again = () => {
      times += 1;
      turnTo(now.current + by * (times > 12 ? 3 : 1), false);
      held.current = setTimeout(again, PACE_MS);
    };
    held.current = setTimeout(again, HOLD_MS);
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
        onScroll={(e) => {
          const at = Math.round(e.currentTarget.scrollTop / tall());
          const score = TOP - Math.min(count - 1, Math.max(0, at)) * 10;
          if (!off && score !== n) onChange(String(score));
        }}
        onKeyDown={onKey}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {Array.from({ length: count }, (_, i) => (
          <button
            type="button"
            tabIndex={-1}
            key={i}
            data-near={Math.min(2, Math.abs(i - row))}
            aria-hidden={i !== row || undefined}
            onClick={() => !dragged.current && turnTo(i)}
          >
            {TOP - i * 10}
          </button>
        ))}
      </div>
      {/* for a mouse only (intake.css): a finger has the wheel itself, a keyboard its arrow keys */}
      <span className="ob-turn" aria-hidden="true">
        {([-1, 1] as const).map((by) => (
          <button
            type="button"
            tabIndex={-1}
            key={by}
            disabled={off || row + by < 0 || row + by >= count}
            onPointerDown={(e) => {
              if (e.button === 0) hold(by);
            }}
            onPointerUp={letGo}
            onPointerLeave={letGo}
            onPointerCancel={letGo}
          >
            <svg viewBox="0 0 20 20" width="20" height="20">
              <path
                d={by < 0 ? "M5 12.5l5-5 5 5" : "M5 7.5l5 5 5-5"}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ))}
      </span>
    </div>
  );
}
