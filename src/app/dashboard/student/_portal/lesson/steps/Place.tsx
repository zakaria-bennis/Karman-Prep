"use client";

// A mark to carry to its place. It can be dragged from its tile, or the student can press anywhere on the
// sentence and it comes to the finger; the words part where it would land. On a keyboard the arrows walk it
// from gap to gap and Enter lets go. In the wrong gap it turns red and drops back out.
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlaceStep } from "@/lib/lessons/steps";
import { Runs } from "../LessonText";
import { cased, placesOf, plainOf } from "../words";
import { HOLD, SHAKE, feel, spoken, useLater, useSprings } from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

/** How far from a gap the mark can be and still belong to it. */
const REACH = 130;

export function Place({ step, right, wrong }: StepProps<PlaceStep>) {
  const { still, slide, pop, shake } = useSprings();
  const later = useLater();
  const { words, after } = useMemo(() => placesOf(step.text), [step.text]);
  const line = useRef<HTMLParagraphElement>(null);
  const cells = useRef<(HTMLSpanElement | null)[]>([]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  /** The gap the mark is over, by the word it would follow. */
  const [over, setOver] = useState<number | null>(null);
  /** Where the mark is while it is carried, on the screen. */
  const [carry, setCarry] = useState<{ x: number; y: number; touch: boolean } | null>(null);
  const done = placed.length === after.length;
  const stop = /^[.?!]/.test(step.mark);
  const dash = step.mark === "\u2014";

  /** The gap nearest a point on the screen, or null when none is near. */
  const nearest = (x: number, y: number): number | null => {
    let best: number | null = null;
    let far = REACH;
    for (let i = 0; i < words.length - 1; i++) {
      const box = cells.current[i]?.getBoundingClientRect();
      if (!box || placed.includes(i)) continue;
      const d = Math.hypot(x - (box.right + 3), (y - (box.top + box.height / 2)) * 1.7);
      if (d < far) [best, far] = [i, d];
    }
    return best;
  };

  const drop = (i: number | null) => {
    setCarry(null);
    setOver(null);
    if (i === null || done || bad !== null) return;
    if (after.includes(i)) {
      feel(true);
      const all = [...placed, i];
      setPlaced(all);
      if (all.length === after.length) right();
      return;
    }
    feel(false);
    setBad(i);
    wrong(step.no);
    later(HOLD, () => setBad(null));
  };
  const latest = useRef({ nearest, drop });
  latest.current = { nearest, drop };

  const carrying = carry !== null;
  useEffect(() => {
    if (!carrying) return;
    const move = (e: PointerEvent) => {
      setCarry({ x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" });
      setOver(latest.current.nearest(e.clientX, e.clientY));
    };
    const up = (e: PointerEvent) =>
      latest.current.drop(latest.current.nearest(e.clientX, e.clientY));
    const away = () => latest.current.drop(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", away);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", away);
    };
  }, [carrying]);

  const lift = (e: React.PointerEvent) => {
    if (done || bad !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    line.current?.focus({ preventScroll: true });
    setCarry({ x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" });
    setOver(nearest(e.clientX, e.clientY));
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (done || bad !== null) return;
    const free = words.slice(0, -1).flatMap((_, i) => (placed.includes(i) ? [] : [i]));
    const now = over === null ? -1 : free.indexOf(over);
    if (e.key === "ArrowRight" || e.key === "ArrowDown")
      setOver(free[Math.min(free.length - 1, now + 1)]);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") setOver(free[Math.max(0, now - 1)]);
    else if ((e.key === "Enter" || e.key === " ") && over !== null) drop(over);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const name = (spoken(step.mark) ?? "mark").toLowerCase();
  const said =
    over === null
      ? "not placed"
      : `after ${plainOf(words[over].runs.map((r) => r.value).join(""))}`;

  return (
    <>
      <p
        ref={line}
        className={s.sentence}
        data-carry={done ? "done" : "on"}
        data-long={step.text.length > 150 || undefined}
        role="slider"
        tabIndex={done ? -1 : 0}
        aria-label={`Where the ${name} goes. Arrow keys move it, Enter puts it there. ${plainOf(step.text.replaceAll("^", ""))}`}
        aria-valuemin={0}
        aria-valuemax={words.length - 2}
        aria-valuenow={over ?? 0}
        aria-valuetext={said}
        onKeyDown={onKey}
        onPointerDown={lift}
      >
        {words.map((w, i) => {
          const put = placed.includes(i);
          const word = stop && i > 0 && placed.includes(i - 1) ? cased(w, true) : w;
          // the words on either side of the gap part a little, to show where it would land
          const nudge = over === i ? -5 : over !== null && i === over + 1 ? 5 : 0;
          return (
            <span key={i}>
              <motion.span
                ref={(el) => void (cells.current[i] = el)}
                layout="position"
                className={s.word}
                animate={{ x: still ? 0 : nudge }}
                transition={slide}
              >
                <Runs runs={word.runs} />
                {put && (
                  <motion.span
                    className={s.landed}
                    initial={still ? false : { y: -22, scale: 1.7, opacity: 0 }}
                    animate={{ y: 0, scale: 1, opacity: 1 }}
                    transition={pop}
                  >
                    {step.mark}
                  </motion.span>
                )}
                {!put && (over === i || bad === i) && (
                  <motion.span
                    className={s.ghost}
                    data-bad={bad === i || undefined}
                    aria-hidden="true"
                    animate={bad === i && !still ? SHAKE : undefined}
                    transition={shake}
                  >
                    {step.mark}
                  </motion.span>
                )}
              </motion.span>
              {put && dash ? "" : " "}
            </span>
          );
        })}
      </p>
      <div className={s.tray} data-marks="" data-one="">
        <span className={s.spot} data-mark="">
          <span className={s.tile} data-ghost="" aria-hidden="true">
            {step.mark}
          </span>
          {!carry && !done && bad === null && (
            <motion.span
              className={s.tile}
              data-hold=""
              aria-hidden="true"
              initial={still ? false : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={pop}
              onPointerDown={lift}
            >
              {step.mark}
            </motion.span>
          )}
        </span>
      </div>
      {carry && (
        <span
          className={s.carried}
          aria-hidden="true"
          // a finger hides what is under it, so the mark rides above it
          style={{
            transform: `translate(${carry.x}px, ${carry.y - (carry.touch ? 62 : 0)}px) translate(-50%, -50%)`,
          }}
        >
          {step.mark}
        </span>
      )}
    </>
  );
}
