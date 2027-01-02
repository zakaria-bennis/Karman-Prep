"use client";

// A sentence, or a line of math, with one gap. The tile that is picked flies into it: the words make room,
// and a period turns the next letter into a capital. A wrong one shakes and goes back. When several tiles
// are right (a period and a semicolon do the same job) the student tries each.
import { motion } from "framer-motion";
import { useId, useMemo, useRef, useState } from "react";
import type { FillStep } from "@/lib/lessons/steps";
import { cased, wordsOf, type Word } from "../words";
import { LessonText, Runs } from "../LessonText";
import {
  Face,
  HOLD,
  SHAKE,
  Tile,
  feel,
  isMark,
  toldApart,
  useLater,
  useNumberKeys,
  useSprings,
} from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

export function Fill({ step, right, wrong, say }: StepProps<FillStep>) {
  const id = useId();
  const { slide, shake, still } = useSprings();
  const later = useLater();
  const slot = useRef<HTMLSpanElement>(null);
  const words = useMemo(() => wordsOf(step.text), [step.text]);
  const rights = useMemo(() => [step.right].flat(), [step.right]);
  /** The tile in the gap. */
  const [at, setAt] = useState<number | null>(null);
  const [bad, setBad] = useState(false);
  const [spent, setSpent] = useState<number[]>([]);
  const [got, setGot] = useState<number[]>([]);
  const done = got.length === rights.length;
  const longest = step.tiles.reduce((a, b) => (b.length > a.length ? b : a), "");
  const marks = step.tiles.every((t) => t === "" || isMark(t));

  const pick = (i: number) => {
    if (done || bad || i === at || i >= step.tiles.length || spent.includes(i)) return;
    setAt(i);
    if (rights.includes(i)) {
      feel(true);
      const all = [...new Set([...got, i])];
      setGot(all);
      if (all.length === rights.length) right();
      else if (step.more) say(step.more);
      return;
    }
    feel(false);
    setBad(true);
    wrong(step.no[i] ?? "Not that one.");
    later(HOLD, () => {
      setBad(false);
      setAt(null);
      setSpent((x) => [...x, i]);
    });
  };
  useNumberKeys(pick, !done);

  const inside = at === null ? null : step.tiles[at];
  const gap = words.findIndex((w) => w.gap !== undefined);
  // a full stop: the next word starts with a capital
  const capital = inside !== null && /^[.?!]/.test(inside);
  const shown = words.map((w, i) => (i === gap + 1 && capital ? cased(w, true) : w));

  const hole = (
    <motion.span
      ref={slot}
      className={s.hole}
      data-empty={inside === null || (inside === "" && !done) || undefined}
      data-marks={marks || undefined}
      data-bad={bad || undefined}
      data-good={(!bad && inside !== null) || undefined}
      animate={bad && !still ? SHAKE : { x: 0 }}
      transition={shake}
    >
      {inside === null ? (
        <>
          {/* an empty gap has to be heard: without the word, a listener cannot know where the tile goes */}
          <span className="sr-only"> blank </span>
          <span className={s.holeRoom} aria-hidden="true">
            {marks ? "" : <Face text={longest} />}
          </span>
        </>
      ) : (
        inside !== "" && (
          <motion.span
            key={at}
            layoutId={`${id}${at}`}
            layout="position"
            transition={slide}
            className={s.inside}
          >
            <LessonText text={inside} display />
          </motion.span>
        )
      )}
    </motion.span>
  );

  return (
    <>
      <p className={s.sentence} data-long={step.text.length > 150 || undefined}>
        {shown.map((w, i) => (
          <WordView key={i} word={w} move={slide} hole={w.gap === undefined ? null : hole} />
        ))}
      </p>
      <div className={s.tray} role="group" aria-label="Choices" data-marks={marks || undefined}>
        {step.tiles.map((t, i) => (
          <Tile
            key={i}
            text={t}
            said={toldApart(step.tiles, i)}
            id={`${id}${i}`}
            away={at === i && t !== ""}
            spent={spent.includes(i)}
            disabled={done || bad}
            number={i + 1}
            target={() => slot.current?.getBoundingClientRect() ?? null}
            onPick={() => pick(i)}
          />
        ))}
      </div>
    </>
  );
}

/** One word, which slides to its new place when the line around it changes. */
export function WordView({
  word,
  move,
  hole = null,
}: {
  word: Word;
  move: object;
  hole?: React.ReactNode;
}) {
  const cut = word.gap ?? word.runs.length;
  return (
    <>
      {word.para && <br />}
      <motion.span layout="position" transition={move} className={s.word}>
        <Runs runs={word.runs.slice(0, cut)} />
        {hole}
        <Runs runs={word.runs.slice(cut)} />
      </motion.span>{" "}
    </>
  );
}
