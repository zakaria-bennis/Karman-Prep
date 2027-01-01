"use client";

// A problem worked line by line. The lines that are given write themselves; on the others the student picks
// the next line, and it goes up into the work. A wrong line says what slipped.
import { motion } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { WorkStep } from "@/lib/lessons/steps";
import { Figure } from "../figures/Figure";
import { LessonText } from "../LessonText";
import { scattered } from "../words";
import { HOLD, SHAKE, feel, inWords, spoken, useLater, useNumberKeys, useSprings } from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

/** A given line stays alone this long before the next one comes. */
const BEAT = 750;

export function Work({ step, right, wrong, say }: StepProps<WorkStep>) {
  const id = useId();
  const { still, slide, pop, shake } = useSprings();
  const later = useLater();
  /** Lines finished. */
  const [n, setN] = useState(0);
  const [bad, setBad] = useState<number | null>(null);
  const [out, setOut] = useState<number[]>([]);
  const foot = useRef<HTMLDivElement>(null);
  const now = step.lines[n];
  const asks = !!now?.wrong;
  const done = n >= step.lines.length;
  // 0 is the right line
  const choices = useMemo(() => {
    const line = step.lines[n];
    return line?.wrong ? [line.show, ...line.wrong] : [];
  }, [step.lines, n]);
  const order = useMemo(() => scattered(choices.length, choices.join()), [choices]);

  const next = () => {
    setOut([]);
    if (n + 1 >= step.lines.length) right();
    setN(n + 1);
  };
  const latest = useRef(next);
  latest.current = next;
  // a given line writes itself, then hands over
  useEffect(() => {
    if (done || asks) return;
    const t = window.setTimeout(() => latest.current(), n === 0 ? BEAT * 0.6 : BEAT);
    return () => window.clearTimeout(t);
  }, [n, asks, done]);
  useEffect(() => {
    if (n > 0)
      foot.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [n, still]);

  // the keyboard goes with the work: to the first of the next line's answers, whichever was pressed
  const group = useRef<HTMLDivElement>(null);
  const along = useRef(false);
  useEffect(() => {
    if (!asks || !along.current) return;
    along.current = false;
    group.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [n, asks]);

  const pick = (c: number) => {
    if (!asks || bad !== null || out.includes(c)) return;
    if (c === 0) {
      feel(true);
      along.current = !!group.current?.contains(document.activeElement);
      say("");
      return next();
    }
    feel(false);
    setBad(c);
    wrong(now.no?.[c - 1] ?? "Not that line.");
    later(HOLD, () => {
      setBad(null);
      setOut((x) => [...x, c]);
    });
  };
  useNumberKeys((i) => order[i] !== undefined && pick(order[i]), asks);

  return (
    <>
      {step.figure && <Figure fig={step.figure} className={`${s.figure} ${s.over}`} />}
      <p className={s.sentence} data-long={step.text.length > (step.figure ? 50 : 90) || undefined}>
        <LessonText text={step.text} />
      </p>
      <ol className={s.work}>
        {step.lines.slice(0, asks ? n + 1 : n + (done ? 0 : 1)).map((line, i) => {
          const open = i === n && asks;
          return (
            <motion.li
              key={i}
              initial={still ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={slide}
              data-open={open || undefined}
            >
              <span className={s.workSay}>
                <LessonText text={line.say} />
              </span>
              {!open && (
                <motion.span
                  className={s.workShow}
                  layoutId={line.wrong ? `${id}${i}` : undefined}
                  layout="position"
                  transition={slide}
                >
                  <LessonText text={line.show} display />
                </motion.span>
              )}
            </motion.li>
          );
        })}
      </ol>
      {asks && (
        <div
          className={s.options}
          data-short=""
          role="group"
          aria-label="The next line"
          ref={group}
          key={n}
        >
          {order.map((c, i) => (
            <motion.button
              key={c}
              type="button"
              className={s.option}
              layoutId={c === 0 ? `${id}${n}` : undefined}
              layout="position"
              data-tile={i + 1}
              aria-label={spoken(choices[c])}
              data-state={c === bad ? "wrong" : out.includes(c) ? "out" : undefined}
              disabled={out.includes(c)}
              onClick={() => pick(c)}
              whileTap={still ? undefined : { scale: 0.97 }}
              initial={still ? false : { opacity: 0, y: 10 }}
              animate={
                c === bad && !still ? { ...SHAKE, opacity: 1, y: 0 } : { opacity: 1, y: 0, x: 0 }
              }
              transition={c === bad ? shake : { ...pop, delay: still ? 0 : 0.05 * i }}
            >
              <LessonText text={choices[c]} display />
            </motion.button>
          ))}
        </div>
      )}
      {/* for who listens: the line that is done, and what the next one is */}
      <p className="sr-only" role="status">
        {n > 0 && asks && bad === null && !out.length && `Right. Next: ${inWords(now.say)}`}
      </p>
      <div ref={foot} />
    </>
  );
}
