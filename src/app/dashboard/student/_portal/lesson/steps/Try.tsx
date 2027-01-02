"use client";

// A question like the test's, at the end of a lesson: four choices with their letters, one answer. The
// reason shows under it either way; after a miss the player brings a second one like it.
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { TryStep } from "@/lib/lessons/steps";
import { Figure } from "../figures/Figure";
import { LessonText } from "../LessonText";
import { SHAKE, feel, toldApart, useNumberKeys, useSprings } from "./kit";
import s from "./steps.module.css";

const LETTERS = ["A", "B", "C", "D"];

export function Try({ q, onPick }: { q: TryStep["q"]; onPick(ok: boolean): void }) {
  const { still, pop, shake, slide } = useSprings();
  const [picked, setPicked] = useState<number | null>(null);
  const why = useRef<HTMLDivElement>(null);
  const done = picked !== null;
  const pick = (i: number) => {
    if (done || i >= q.choices.length) return;
    feel(i === q.right);
    setPicked(i);
    onPick(i === q.right);
  };
  useNumberKeys(pick, !done);
  useEffect(() => {
    if (done)
      why.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [done, still]);
  return (
    // what it is about on the left and the question on the right, as in the quiz, where there is room
    <div className={s.try} data-about={q.passage || q.figure ? "" : undefined}>
      {(q.passage || q.figure) && (
        <div className={s.about}>
          {q.passage && (
            <div className={s.passage}>
              {q.passage.split("\n\n").map((p, i) => (
                <LessonText key={i} text={p} as="p" />
              ))}
            </div>
          )}
          {q.figure && <Figure fig={q.figure} className={s.figure} />}
        </div>
      )}
      <div className={s.asked}>
        <p className={s.question}>
          <LessonText text={q.text} />
        </p>
        <ul className={s.letters} aria-label="Answer choices">
          {q.choices.map((c, i) => {
            const said = toldApart(q.choices, i);
            return (
              <li key={i}>
                <motion.button
                  type="button"
                  className={s.letter}
                  aria-label={
                    said &&
                    `${LETTERS[i]} ${said}${!done ? "" : i === q.right ? ", right answer" : i === picked ? ", not right" : ""}`
                  }
                  data-state={
                    !done ? undefined : i === q.right ? "right" : i === picked ? "wrong" : "out"
                  }
                  disabled={done}
                  onClick={() => pick(i)}
                  whileTap={still ? undefined : { scale: 0.985 }}
                  animate={picked === i && i !== q.right && !still ? SHAKE : { x: 0 }}
                  transition={picked === i ? shake : pop}
                >
                  <i>{LETTERS[i]}</i>
                  <LessonText text={c} display />
                  {done && (i === q.right || i === picked) && (
                    <span className="sr-only">
                      {i === q.right ? ", right answer" : ", not right"}
                    </span>
                  )}
                </motion.button>
              </li>
            );
          })}
        </ul>
        {/* there before it has words, or a screen reader says nothing */}
        <div role="status">
          {done && (
            <motion.div
              ref={why}
              className={s.reason}
              data-good={picked === q.right || undefined}
              initial={still ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={slide}
            >
              <span className="sr-only">
                {picked === q.right ? "Right. " : `Not right. The answer is ${LETTERS[q.right]}. `}
              </span>
              <LessonText text={q.why} />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
