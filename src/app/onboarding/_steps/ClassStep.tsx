"use client";

// The math class and the English class on a wheel (founder, 2026-12-30: "C, the wheel"), like the score question:
// the class in the middle is the answer, and Continue takes it. The line under it is for a class that is not
// on the wheel: a tap answers and moves on, and the study plan then stays as it is without a class.
// Styles: app/onboarding/class-wheel.css over the score wheel's (intake.css).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ENGLISH_CLASSES,
  MATH_CLASSES,
  NO_CLASS,
  type EnglishClass,
  type MathClass,
} from "@/lib/study-plan/classes";

type AnyClass = MathClass | EnglishClass;
/** Where each wheel opens: a class with others above and below it. */
const START = { math: "algebra_2", english: "regular" } as const;

export function ClassStep({
  subject,
  words,
  value,
  onChange,
  onNone,
}: {
  subject: "math" | "english";
  words: { headline: string; field: string; none: string };
  value: AnyClass | null;
  onChange: (v: AnyClass) => void;
  onNone: () => void;
}) {
  const list: readonly (readonly [AnyClass, string])[] =
    subject === "math" ? MATH_CLASSES : ENGLISH_CLASSES;
  const wheel = useRef<HTMLDivElement>(null);
  const at = (id: AnyClass | null) => list.findIndex(([x]) => x === id);
  const [row, setRow] = useState(() => Math.max(0, at(value) < 0 ? at(START[subject]) : at(value)));
  const tall = () => (wheel.current?.firstElementChild as HTMLElement | null)?.offsetHeight || 1;

  // the wheel always holds a class, so Continue always has an answer; "none" given before stays until it turns
  const first = useRef({ value, onChange, id: list[row][0] });
  useEffect(() => {
    if (first.current.value === null) first.current.onChange(first.current.id);
  }, []);
  // the class stays in the middle at first, and when a turned phone changes the rows' height
  const now = useRef(row);
  now.current = row;
  useLayoutEffect(() => {
    const el = wheel.current;
    if (!el) return;
    const settle = () => void (el.scrollTop = now.current * tall());
    settle();
    if (typeof ResizeObserver === "undefined") return;
    const sized = new ResizeObserver(settle);
    sized.observe(el);
    return () => sized.disconnect();
  }, []);

  const choose = (to: number) => {
    setRow(to);
    onChange(list[to][0]);
  };
  const turnTo = (to: number, smooth = true) => {
    const next = Math.min(list.length - 1, Math.max(0, to));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (next === row) return choose(next);
    wheel.current?.scrollTo({ top: next * tall(), behavior: smooth && !still ? "smooth" : "auto" });
  };
  const keys: Record<string, number> = {
    ArrowUp: row - 1,
    ArrowDown: row + 1,
    Home: 0,
    End: list.length - 1,
  };

  return (
    <>
      <h1>{words.headline}</h1>
      <div className="ob-wheel ob-classes">
        <div
          ref={wheel}
          role="spinbutton"
          tabIndex={0}
          aria-label={words.field}
          aria-valuemin={1}
          aria-valuemax={list.length}
          aria-valuenow={row + 1}
          aria-valuetext={list[row][1]}
          onScroll={(e) => {
            const to = Math.round(e.currentTarget.scrollTop / tall());
            if (to !== row && to >= 0 && to < list.length) choose(to);
          }}
          onKeyDown={(e) => {
            if (!(e.key in keys)) return;
            e.preventDefault();
            turnTo(keys[e.key], false);
          }}
        >
          {list.map(([id, name], i) => (
            <button
              type="button"
              tabIndex={-1}
              key={id}
              data-near={Math.min(2, Math.abs(i - row))}
              aria-hidden={i !== row || undefined}
              onClick={() => {
                turnTo(i);
                wheel.current?.focus({ preventScroll: true });
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="ob-skip" aria-pressed={value === NO_CLASS} onClick={onNone}>
        {words.none}
      </button>
    </>
  );
}
