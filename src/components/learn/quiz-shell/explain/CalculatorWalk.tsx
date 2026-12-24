"use client";
// The answer worked on Karman's own calculator (founder, 2026-12-22): the student presses Next, each
// press types one line, and one short sentence says why; Back takes it away again. It is a calculator
// of its own, so nothing the student typed in theirs is touched, and nothing here is kept. The
// calculator is only used through what it already offers (CalculatorLoader).
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  CalculatorHostIdContext,
  CalculatorLoader,
  type CalculatorLoaderProps,
} from "@/components/calculator/CalculatorLoader";
import { sightAt } from "@/lib/explanations/sight";
import type { CalculatorStop } from "@/lib/explanations/view";
import kit from "@/components/portal-kit/kit.module.css";
import MathText from "../../MathText";
import { ChevronIcon } from "../icons";
import { useShellMotion } from "../motion";
import styles from "./explain.module.css";
import { keystrokes } from "./keystrokes";
import { pressFit, pressPoint } from "./press-fit";

type Handle = Parameters<CalculatorLoaderProps["onHandle"]>[0];
const quiet = () => {};
export type WalkLine = CalculatorStop & { fit?: string; point?: [number, number]; first?: boolean };
const lineId = (i: number) => `walk-${i}`;
const KEYS = ["keydown", "keyup", "keypress"] as const;

export function CalculatorWalk({
  lines,
  onStart,
  auto = false,
  onLine,
  words,
}: {
  /** `fit`: the model picked from the regression menu of the table before it, as the menu names it.
   *  `point`: a point of the graph that is pressed to read its coordinates; `first` when its
   *  line has to be chosen before the point can be read. */
  lines: readonly WalkLine[];
  /** The first line is typed. */
  onStart?(): void;
  /** The lines type themselves, one after another, while the student watches (founder, 2026-12-23); then
   *  one button plays them again. */
  auto?: boolean;
  /** How many lines have been typed, so the question can show where the line comes from. */
  onLine?(typed: number): void;
  /** Draws a line's reason; plain text with math unless it is given. */
  words?(why: string): ReactNode;
}) {
  const { reduced } = useShellMotion();
  const hostId = useId();
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [chrome, setChrome] = useState<HTMLDivElement | null>(null);
  const [handle, setHandle] = useState<Handle>(null);
  // a calculator is heavy, and a report can hold many questions: only one in sight is drawn. Out of
  // sight and back, the lines typed so far are typed again.
  const [near, setNear] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (!frame || typeof IntersectionObserver === "undefined") return;
    // opening one of the calculator's menus reports it gone for a frame: only a lasting absence counts
    let leaving = 0;
    const io = new IntersectionObserver(
      (seen) => {
        window.clearTimeout(leaving);
        if (seen[seen.length - 1].isIntersecting) setNear(true);
        else leaving = window.setTimeout(() => setNear(false), 400);
      },
      { rootMargin: "400px" }
    );
    io.observe(frame);
    return () => {
      window.clearTimeout(leaving);
      io.disconnect();
    };
  }, [frame]);
  // how many lines have been typed
  const [at, setAt] = useState(0);
  const typed = useRef(0);
  const onHandle = useCallback((h: Handle) => {
    typed.current = 0;
    // it opens with an empty first line: the walk's own first line takes its place
    if (h)
      for (const { id } of h.calculator.getExpressions()) h.calculator.removeExpression({ id });
    setHandle(h);
  }, []);

  // the quiz's own keys (letters pick an answer) are not for what is typed in here
  useEffect(() => {
    if (!frame) return;
    const stop = (e: Event) => e.stopPropagation();
    for (const type of KEYS) frame.addEventListener(type, stop);
    return () => {
      for (const type of KEYS) frame.removeEventListener(type, stop);
    };
  }, [frame]);

  // The calculator is brought to the line the student is on: lines past it are taken away, the new
  // one is typed a key at a time, as a hand would.
  useEffect(() => {
    if (!handle) return;
    const { calculator } = handle;
    const before = typed.current;
    typed.current = at;
    const look = (i: number) => {
      const view = sightAt(lines, i);
      if (view) calculator.setMathBounds(view);
    };
    for (let i = before; i > at; i--) calculator.removeExpression({ id: lineId(i - 1) });
    const put = (i: number, latex?: string) => {
      const { line, table } = lines[i];
      if (table)
        calculator.setExpression({
          id: lineId(i),
          type: "table",
          columns: table.map((c) => ({ latex: c.name, values: [...c.values] })),
        });
      else if (line) calculator.setExpression({ id: lineId(i), latex: latex ?? line });
    };
    // more than one line at once only when a calculator that failed is mounted again
    for (let i = before; i < at - 1; i++) put(i);
    look(at);
    if (at <= before) return;
    const { line, fit, point, first } = lines[at - 1];
    if (fit && frame) return pressFit(frame, fit, { reduced, ring: styles.press });
    if (point && frame)
      return pressPoint(
        frame,
        () => {
          const { mathCoordinates: m, pixelCoordinates: p } = calculator.graphpaperBounds;
          return {
            x: ((point[0] - m.left) / (m.right - m.left)) * p.width,
            y: ((m.top - point[1]) / (m.top - m.bottom)) * p.height,
          };
        },
        { reduced, ring: styles.press, first }
      );
    if (reduced || !line || lines[at - 1].table) return put(at - 1);
    const keys = keystrokes(line);
    let k = 0;
    const key = () => {
      put(at - 1, keys[k++]);
      if (k < keys.length) timer = window.setTimeout(key, 55);
    };
    let timer = window.setTimeout(key, 60);
    return () => {
      window.clearTimeout(timer);
      // moved on before the line was finished: it is finished at once
      if (k < keys.length && typed.current >= at) put(at - 1);
    };
  }, [handle, at, lines, reduced, frame]);

  useEffect(() => onLine?.(at), [onLine, at]);

  // by itself: the next line once this one has been typed and read
  useEffect(() => {
    if (!auto || !handle || at === lines.length) return;
    const last = lines[at - 1];
    const read = !last ? 500 : last.fit ? 5200 : 1900 + keystrokes(last.line ?? "").length * 55;
    const timer = window.setTimeout(() => setAt((n) => n + 1), read);
    return () => window.clearTimeout(timer);
  }, [auto, handle, at, lines]);

  const why = at === 0 ? null : lines[at - 1].why;
  return (
    <div className={styles.calculator} data-auto={auto || undefined}>
      <div className={styles.reason} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={at}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {why
              ? (words?.(why) ?? <MathText text={why} />)
              : auto
                ? ""
                : "Each press types one line."}
          </motion.p>
        </AnimatePresence>
      </div>
      {auto ? (
        <button
          type="button"
          className={kit.quiet}
          disabled={at < lines.length}
          onClick={() => setAt(0)}
        >
          Watch again
        </button>
      ) : (
        <div className={styles.move}>
          <button type="button" disabled={at === 0} onClick={() => setAt((n) => n - 1)}>
            <ChevronIcon dir="left" size={18} />
            <span>Back</span>
          </button>
          <button
            type="button"
            disabled={at === lines.length}
            onClick={() => {
              setAt((n) => n + 1);
              onStart?.();
            }}
          >
            <span>Next line</span>
            <ChevronIcon size={18} />
          </button>
        </div>
      )}
      <div
        ref={setFrame}
        className={styles.screen}
        data-calculator-walk=""
        tabIndex={-1}
        aria-label="Karman calculator"
      >
        <div ref={setChrome} className={styles.chrome} />
        <CalculatorHostIdContext.Provider value={hostId}>
          <CalculatorLoader
            active={near}
            frame={frame}
            chromeSlot={chrome}
            reducedMotion={reduced}
            announceReset={false}
            onStatus={quiet}
            onHandle={onHandle}
          />
        </CalculatorHostIdContext.Provider>
      </div>
    </div>
  );
}
