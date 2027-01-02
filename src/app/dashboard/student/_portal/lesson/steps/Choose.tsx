"use client";

// One right answer of two to four. A tap is the answer: the right one lights up and the rest step back; a
// wrong one shakes, says why, and steps out, and the student goes again.
import { motion } from "framer-motion";
import { useState } from "react";
import type { ChooseStep } from "@/lib/lessons/steps";
import { Figure } from "../figures/Figure";
import { LessonText } from "../LessonText";
import { plainOf } from "../words";
import { HOLD, SHAKE, feel, toldApart, useLater, useNumberKeys, useSprings } from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

const BLANK = /_{3,}/;

export function Choose({ step, right, wrong }: StepProps<ChooseStep>) {
  const { still, pop, shake } = useSprings();
  const later = useLater();
  const [picked, setPicked] = useState<number | null>(null);
  const [bad, setBad] = useState<number | null>(null);
  const [out, setOut] = useState<number[]>([]);
  const done = picked !== null;
  const short = step.options.every((o) => plainOf(o).length <= 16);
  // the answer goes into the blank it was asked for
  const [before, after] = (step.text ?? "").split(BLANK);
  // answers that are sentences sit beside their picture, where there is room
  const beside = !!step.figure && !short;

  const pick = (i: number) => {
    if (done || bad !== null || out.includes(i) || i >= step.options.length) return;
    feel(i === step.right);
    if (i === step.right) {
      setPicked(i);
      return right();
    }
    setBad(i);
    wrong(step.no[i] ?? "Not that one.");
    later(HOLD, () => {
      setBad(null);
      setOut((x) => [...x, i]);
    });
  };
  useNumberKeys(pick, !done);

  return (
    <div className={s.choose} data-beside={beside || undefined}>
      {step.figure && <Figure fig={step.figure} className={s.figure} />}
      <div className={s.answer}>
        {step.text && (
          <p className={s.sentence} data-long={step.text.length > 110 || undefined}>
            {after === undefined || picked === null || step.apart ? (
              <LessonText text={step.text} />
            ) : (
              <>
                <LessonText text={before} />
                <motion.span
                  className={s.landed}
                  initial={still ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={pop}
                >
                  <LessonText text={step.options[picked]} />
                </motion.span>
                <LessonText text={after} />
              </>
            )}
          </p>
        )}
        <div
          className={s.options}
          data-short={short || undefined}
          role="group"
          aria-label="Choices"
        >
          {step.options.map((o, i) => (
            <motion.button
              key={i}
              type="button"
              className={s.option}
              data-tile={i + 1}
              aria-label={toldApart(step.options, i)}
              data-state={
                i === picked
                  ? "right"
                  : i === bad
                    ? "wrong"
                    : out.includes(i) || done
                      ? "out"
                      : undefined
              }
              disabled={done || out.includes(i)}
              onClick={() => pick(i)}
              whileTap={still ? undefined : { scale: 0.98 }}
              animate={
                still
                  ? undefined
                  : i === bad
                    ? SHAKE
                    : i === picked
                      ? { scale: [1, 1.03, 1] }
                      : { x: 0 }
              }
              transition={
                i === picked && !still
                  ? { duration: 0.34, ease: "easeOut" }
                  : i === bad
                    ? shake
                    : pop
              }
            >
              <LessonText text={o} display />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
