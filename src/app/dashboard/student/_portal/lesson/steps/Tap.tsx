"use client";

// Find it and tap it: a word, or a piece of a sentence or a passage. What it does is what the rule does:
// the wrong word turns into the right one, the extra piece lifts out and the sentence closes up behind it,
// or the piece is marked. The arrows walk from one to the next, so a keyboard has one stop, not thirty.
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import type { TapStep } from "@/lib/lessons/steps";
import { LessonText, Runs } from "../LessonText";
import { cased, piecesOf, plainOf, type Word } from "../words";
import { HOLD, SHAKE, feel, marksInWords, useLater, useSprings } from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

const textOf = (words: Word[]) => words.map((w) => w.runs.map((r) => r.value).join("")).join(" ");

export function Tap({ step, right, wrong }: StepProps<TapStep>) {
  const { still, slide, pop, shake } = useSprings();
  const later = useLater();
  const pieces = useMemo(() => piecesOf(step.text), [step.text]);
  const want = pieces.flatMap((p, i) => (p.right ? [i] : []));
  const [got, setGot] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  /** The one stop of the keyboard. */
  const [stop, setStop] = useState(0);
  const root = useRef<HTMLParagraphElement>(null);
  const done = got.length === want.length;
  const then = step.then ?? "mark";
  const chunks = step.text.includes(" / ");
  // the first piece lifted out: what follows it now starts the sentence
  const headGone = then === "lift" && got.includes(0);

  const pick = (i: number) => {
    if (done || got.includes(i)) return;
    if (!pieces[i].right) {
      feel(false);
      setBad(i);
      wrong(step.no);
      later(HOLD, () => setBad((b) => (b === i ? null : b)));
      return;
    }
    feel(true);
    const all = [...got, i];
    setGot(all);
    if (all.length === want.length) right();
  };

  const onKey = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(pieces.length - 1, stop + by));
    setStop(next);
    root.current?.querySelector<HTMLElement>(`[data-piece="${next}"]`)?.focus();
  };

  return (
    <p
      ref={root}
      role="group"
      aria-label={
        chunks
          ? "Arrow keys go from piece to piece, Enter takes one"
          : "Arrow keys go from word to word, Enter takes one"
      }
      className={s.sentence}
      data-tap={chunks ? "pieces" : "words"}
      data-long={step.text.length > 150 || undefined}
      data-read={step.text.length > 260 || undefined}
      data-done={done || undefined}
      onKeyDown={onKey}
    >
      {pieces.map((p, i) => {
        const hit = got.includes(i);
        const gone = hit && then === "lift";
        const fixed = hit && then === "fix" && step.fix !== undefined;
        const fix = `${step.fix ?? ""}${p.tail}`;
        return (
          <span key={i}>
            <motion.span
              role="button"
              tabIndex={done ? -1 : i === stop ? 0 : -1}
              data-piece={i}
              aria-label={
                fixed
                  ? plainOf(fix)
                  : !gone &&
                      p.words.length < 3 &&
                      p.words.every((w) => w.runs.every((r) => r.kind === "text")) &&
                      /[,;:]$/.test(textOf(p.words))
                    ? marksInWords(textOf(p.words))
                    : undefined
              }
              aria-disabled={done || undefined}
              className={s.piece}
              data-gone={gone || undefined}
              data-state={gone ? undefined : hit ? "right" : bad === i ? "wrong" : undefined}
              onClick={() => pick(i)}
              onFocus={() => setStop(i)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                // Enter on a word is not Enter on Next
                e.stopPropagation();
                pick(i);
              }}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {fixed ? (
                  <motion.span
                    key="fix"
                    className={s.word}
                    layout="position"
                    initial={still ? false : { y: 22, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={pop}
                  >
                    <LessonText text={fix} />
                  </motion.span>
                ) : gone ? null : (
                  p.words.map((w, k) => (
                    <motion.span
                      key={k}
                      layout="position"
                      className={s.word}
                      animate={bad === i && !still ? SHAKE : { x: 0, y: 0, opacity: 1 }}
                      exit={
                        still
                          ? { opacity: 0, transition: { duration: 0 } }
                          : {
                              y: -34,
                              opacity: 0,
                              transition: {
                                duration: 0.32,
                                delay: k * 0.018,
                                ease: [0.16, 1, 0.3, 1],
                              },
                            }
                      }
                      transition={bad === i ? shake : slide}
                    >
                      <Runs runs={(headGone && i === 1 && k === 0 ? cased(w, true) : w).runs} />
                      {k < p.words.length - 1 ? "\u00a0" : ""}
                    </motion.span>
                  ))
                )}
              </AnimatePresence>
            </motion.span>
            {/* a piece that opens with its comma stands right against the word before it */}
            {/^[,.;:)]/.test(pieces[i + 1]?.words[0]?.runs[0]?.value ?? "") && !gone ? "" : " "}
          </span>
        );
      })}
    </p>
  );
}
