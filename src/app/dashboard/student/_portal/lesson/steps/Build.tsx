"use client";

// Tiles put in order: an equation from a story, a sentence from its pieces. Each tap sends the next tile up
// into the line; a tap on one in the line brings it back. When the line is full it answers by itself: right,
// and it closes up into one piece; wrong, and what does not belong falls back out.
import { motion } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { BuildStep } from "@/lib/lessons/steps";
import { LessonText } from "../LessonText";
import { mixed } from "../words";
import { HOLD, SHAKE, Tile, feel, spoken, useLater, useNumberKeys, useSprings } from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

export function Build({ step, right, wrong }: StepProps<BuildStep>) {
  const id = useId();
  const { still, slide, shake } = useSprings();
  const later = useLater();
  const order = useMemo(() => mixed(step.tiles.length, step.tiles.join()), [step.tiles]);
  const answers = useMemo(
    () => [Array.from({ length: step.use }, (_, i) => i), ...(step.also ?? [])],
    [step.use, step.also]
  );
  const [line, setLine] = useState<number[]>([]);
  const [bad, setBad] = useState(false);
  const [done, setDone] = useState(false);
  // what the eye sees in the line, for who listens: how full it is, and what fell out of it
  const [heard, setHeard] = useState("");
  // two tiles that read the same are the same tile
  const same = (a: number, b: number) => step.tiles[a] === step.tiles[b];

  // a piece that is laid takes the keyboard's place with it: the keyboard goes on to the next piece in the tray
  const tray = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  useEffect(() => {
    if (!held.current || bad) return;
    held.current = false;
    if (!done) tray.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [line, bad, done]);

  const add = (tile: number) => {
    if (done || bad || line.includes(tile)) return;
    held.current = !!tray.current?.contains(document.activeElement);
    const next = [...line, tile];
    setLine(next);
    setHeard(`${next.length} of ${step.use} placed`);
    if (next.length < step.use) return;
    setHeard("");
    if (answers.some((a) => a.every((t, i) => same(t, next[i])))) {
      feel(true);
      setDone(true);
      return right();
    }
    feel(false);
    setBad(true);
    wrong(step.no);
    later(HOLD + 160, () => {
      setBad(false);
      // what was right from the start stays
      const keep = Math.max(
        ...answers.map((a) => {
          const off = a.findIndex((t, i) => !same(t, next[i]));
          return off < 0 ? a.length : off;
        })
      );
      setLine(next.slice(0, keep));
      setHeard(keep ? `Your answer keeps the first ${keep}` : "Your answer is empty again");
    });
  };
  const back = (tile: number) => {
    if (done || bad) return;
    setHeard("");
    setLine((l) => l.filter((t) => t !== tile));
  };
  useNumberKeys((i) => order[i] !== undefined && add(order[i]), !done);

  return (
    <>
      {step.text && (
        <p className={s.sentence} data-long={step.text.length > 90 || undefined}>
          <LessonText text={step.text} />
        </p>
      )}
      <motion.div
        className={s.line}
        data-bad={bad || undefined}
        data-good={done || undefined}
        animate={bad && !still ? SHAKE : { x: 0 }}
        transition={shake}
        role="group"
        aria-label="Your answer"
      >
        {Array.from({ length: step.use }, (_, i) =>
          line[i] === undefined ? (
            <span key={`w${i}`} className={s.well} aria-hidden="true" />
          ) : (
            <motion.button
              key={line[i]}
              type="button"
              layoutId={`${id}${line[i]}`}
              layout="position"
              transition={slide}
              className={s.set}
              aria-label={spoken(step.tiles[line[i]])}
              disabled={done || bad}
              onClick={() => back(line[i])}
            >
              <LessonText text={step.tiles[line[i]]} display />
            </motion.button>
          )
        )}
      </motion.div>
      <p className="sr-only" role="status">
        {heard}
      </p>
      <div ref={tray} className={s.tray} role="group" aria-label="Pieces">
        {order.map((t, i) => (
          <Tile
            key={t}
            text={step.tiles[t]}
            id={`${id}${t}`}
            away={line.includes(t)}
            disabled={done || bad}
            number={i + 1}
            onPick={() => add(t)}
          />
        ))}
      </div>
    </>
  );
}
