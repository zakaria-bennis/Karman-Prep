"use client";
// The answer worked on Karman's own calculator (founder, 2026-12-23): the lines type themselves, one after
// another, while a short sentence says why; one button plays them again. It is a calculator of its own, so
// nothing the student typed in theirs is touched, and nothing here is kept. The calculator is only used
// through what it already offers (CalculatorLoader).
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  CalculatorHostIdContext,
  CalculatorLoader,
  type CalculatorLoaderProps,
} from "@/components/calculator/CalculatorLoader";
import { drawsCircle, evenUnits, sightAt } from "@/lib/explanations/sight";
import { slideFrom, slideWaits } from "@/lib/explanations/slide";
import { uncolored, type GuideLine } from "@/lib/explanations/guide";
import kit from "@/components/portal-kit/kit.module.css";
import MathText from "../../MathText";
import { useShellMotion } from "../motion";
import shell from "../quiz-shell.module.css";
import styles from "./explain.module.css";
import { followPage, outOfSight, watchHand, type Hand } from "./follow-page";
import { keystrokes } from "./keystrokes";
import { fitRow, keepRow, pressFit, pressPoint, scrollerOf } from "./press-fit";

type Handle = Parameters<CalculatorLoaderProps["onHandle"]>[0];
const quiet = () => {};
const lineId = (i: number) => `walk-${i}`;
/** The point a line reads and how often it is pressed. A line of words after it keeps the point open. */
const pointAt = (lines: readonly GuideLine[], typed: number) => {
  let i = typed - 1;
  const isWords = (l: GuideLine) =>
    !l.point && !l.line && !l.table && !l.fit && l.slide === undefined;
  while (i > 0 && isWords(lines[i])) i--;
  const { point, first } = lines[i];
  return point ? { point, presses: i < typed - 1 ? 0 : first ? 2 : 1 } : null;
};
/** How long a line takes to be typed or pressed, and then looked at. */
const shownFor = (l: GuideLine, steps: number) => {
  if (steps) return 1500 + slideWaits(steps).reduce((a, b) => a + b);
  if (l.fit) return 5200;
  if (l.point) return l.first ? 4200 : 2600;
  return 1900 + keystrokes(l.line ?? "").length * 55;
};
/** Long enough to read its reason, at four words a second; a piece of math counts as two words. */
const readFor = (why: string) =>
  600 +
  uncolored(why)
    .replace(/\\\([\s\S]*?\\\)/g, "m m")
    .split(/\s+/).length *
    250;
/** Under an activity's ending, or behind anything else that has taken its place: the walk waits, since every key it
 *  typed had the unseen calculator drawn again. */
const covered = (el: HTMLElement | null) =>
  el?.checkVisibility?.({ visibilityProperty: true }) === false;
const LOOK_AGAIN = 400;
const KEYS = ["keydown", "keyup", "keypress"] as const;

export function CalculatorWalk({
  lines,
  reason = "",
  onLine,
  onAsked,
  words,
}: {
  lines: readonly GuideLine[];
  /** What stands above the calculator and is read first: why the answer was wrong. */
  reason?: string;
  /** How many lines have been typed, so the question can show where the line comes from. */
  onLine?(typed: number): void;
  /** The student pressed for the next line, or to watch it all again. */
  onAsked?(): void;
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
      // the pane or sheet it scrolls in: measured from the window, a calculator just below the edge of a
      // sheet would count as far away, and a long reason above it would keep it from ever starting
      { root: scrollerOf(frame), rootMargin: "400px" }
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
      if (!view) return;
      const round = lines.some((l) => drawsCircle(l.line));
      const size = round && calculator.graphpaperBounds.pixelCoordinates;
      calculator.setMathBounds(size ? evenUnits(view, size) : view);
    };
    for (let i = before; i > at; i--) calculator.removeExpression({ id: lineId(i - 1) });
    const put = (i: number, latex?: string) => {
      const { line, table, slider, slide } = lines[i];
      if (slide !== undefined) {
        const end = slideFrom(lines, i).at(-1);
        if (end) calculator.setExpression({ id: lineId(end.row), latex: end.latex });
        return;
      }
      if (table)
        calculator.setExpression({
          id: lineId(i),
          type: "table",
          columns: table.map((c) => ({ latex: c.name, values: [...c.values] })),
        });
      else if (line && slider) {
        const [min, max, step] = [slider.min, slider.max, slider.step].map(String);
        calculator.setExpression({ id: lineId(i), latex: line, sliderBounds: { min, max, step } });
      } else if (line) calculator.setExpression({ id: lineId(i), latex: latex ?? line });
    };
    // more than one line at once only when a calculator that failed is mounted again
    for (let i = before; i < at - 1; i++) put(i);
    look(at);
    if (at <= before) return;
    const { line, fit } = lines[at - 1];
    const pressed = pointAt(lines, at);
    if (fit && frame) return pressFit(frame, fit, { reduced, ring: styles.press });
    if (pressed && frame)
      return pressPoint(
        frame,
        () => {
          const { mathCoordinates: m, pixelCoordinates: p } = calculator.graphpaperBounds;
          return {
            x: ((pressed.point[0] - m.left) / (m.right - m.left)) * p.width,
            y: ((m.top - pressed.point[1]) / (m.top - m.bottom)) * p.height,
          };
        },
        { reduced, ring: styles.press, presses: pressed.presses }
      );
    const moves = slideFrom(lines, at - 1);
    if (moves.length && !reduced) {
      const waits = slideWaits(moves.length);
      let n = 0;
      let step = 0;
      const move = () => {
        if (covered(frame)) return void (step = window.setTimeout(move, LOOK_AGAIN));
        const { row, latex } = moves[n++];
        calculator.setExpression({ id: lineId(row), latex });
        if (n < moves.length) step = window.setTimeout(move, waits[n]);
      };
      step = window.setTimeout(move, waits[0]);
      return () => {
        window.clearTimeout(step);
        if (n < moves.length && typed.current >= at) put(at - 1);
      };
    }
    if (reduced || !line || lines[at - 1].table || lines[at - 1].slider || moves.length)
      return put(at - 1);
    const keys = keystrokes(line);
    let k = 0;
    const key = () => {
      if (covered(frame)) return void (timer = window.setTimeout(key, LOOK_AGAIN));
      if (frame) fitRow(frame, lineId(at - 1));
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

  // the graph grows and shrinks with the reason above it: once that has settled, a circle is round again
  useEffect(() => {
    if (!handle || !at || !lines.some((l) => drawsCircle(l.line))) return;
    const timer = window.setTimeout(() => {
      const { calculator } = handle;
      const view = sightAt(lines, at);
      if (view)
        calculator.setMathBounds(evenUnits(view, calculator.graphpaperBounds.pixelCoordinates));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [handle, at, lines]);

  // the line in use is whole in the list: a short screen cuts the last one at its lower edge
  useEffect(() => {
    if (!frame || !handle || !at) return;
    const { line, table } = lines[at - 1];
    const row = line || table ? at - 1 : slideFrom(lines, at - 1)[0]?.row;
    if (row === undefined) return;
    // with motion turned off the line stands there at once
    const typedBy = reduced ? 60 : 260 + keystrokes(line ?? "").length * 55;
    let stop: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      stop = keepRow(frame, lineId(row), reduced);
    }, typedBy);
    return () => {
      window.clearTimeout(timer);
      stop?.();
    };
  }, [frame, handle, at, lines, reduced]);

  // on a phone or a short screen the page comes down to the calculator, unless the student scrolls it
  const hand = useRef<Hand>({ at: -Infinity, away: false });
  useEffect(() => (frame ? watchHand(frame, hand.current) : undefined), [frame]);
  useEffect(() => {
    if (!frame || !handle || !at) return;
    return followPage(frame, hand.current, reduced);
  }, [frame, handle, at, reduced]);

  // by itself: the first line at once where the calculator is whole in sight. Where the page has to leave
  // the reason above it, only when that has been read, or the student has come down or asked for the walk
  const asked = useRef(false);
  const reading = Math.max(4500, readFor(reason));
  useEffect(() => {
    if (!handle || at || !lines.length) return;
    let waited = 0;
    const timer = window.setInterval(() => {
      waited += 250;
      if (waited < 500 || covered(frame)) return;
      if (asked.current || waited >= reading || !frame || !outOfSight(frame)) setAt(1);
    }, 250);
    return () => window.clearInterval(timer);
  }, [handle, at, lines, frame, reading]);

  // and the next line once this one has been typed and read
  useEffect(() => {
    if (!handle || !at || at === lines.length) return;
    const last = lines[at - 1];
    const read = Math.max(shownFor(last, slideFrom(lines, at - 1).length), readFor(last.why));
    let timer = 0;
    const next = () => {
      if (covered(frame)) timer = window.setTimeout(next, LOOK_AGAIN);
      else setAt((n) => n + 1);
    };
    timer = window.setTimeout(next, read);
    return () => window.clearTimeout(timer);
  }, [handle, at, lines, frame]);

  // the first line's words stand there before the walk begins: on a phone it waits, and the box looked empty
  const shown = Math.max(at, 1);
  const why = lines[shown - 1]?.why;
  return (
    <div className={styles.calculator} data-auto="">
      <div className={styles.reason} aria-live="polite">
        {/* unseen and unread: every sentence of the walk stands here at once, so the place is as tall as the
            longest one and the calculator under it never moves from line to line */}
        {[...new Set(lines.map((l) => l.why))].map((text) => (
          <p key={text} className={styles.room} aria-hidden="true" data-room="">
            {words?.(text) ?? <MathText text={text} />}
          </p>
        ))}
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={shown}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {why ? (words?.(why) ?? <MathText text={why} />) : ""}
          </motion.p>
        </AnimatePresence>
      </div>
      <button
        type="button"
        className={kit.quiet}
        // it plays by itself; whoever reads faster goes on, once what is being pressed has been pressed
        disabled={at < lines.length && !!(lines[at - 1]?.fit || lines[at - 1]?.point)}
        onClick={() => {
          onAsked?.();
          hand.current.away = false;
          asked.current = true;
          setAt(at < lines.length ? at + 1 : 0);
        }}
      >
        {at < lines.length ? "Next line" : "Watch again"}
      </button>
      <div
        ref={setFrame}
        className={`${styles.screen} ${shell.walk}`}
        data-calculator-walk=""
        tabIndex={-1}
        aria-label="Karman calculator"
      >
        <div ref={setChrome} className={styles.chrome} />
        <CalculatorHostIdContext.Provider value={hostId}>
          {/* the calculator is the browser's own: the server draws only its place */}
          {frame && (
            <CalculatorLoader
              active={near}
              frame={frame}
              chromeSlot={chrome}
              reducedMotion={reduced}
              announceReset={false}
              onStatus={quiet}
              onHandle={onHandle}
            />
          )}
        </CalculatorHostIdContext.Provider>
      </div>
    </div>
  );
}
