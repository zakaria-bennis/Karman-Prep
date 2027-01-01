"use client";

// The end of a lesson: the student's own character cheers, what they went through is ticked off one line
// after another, and the strategy quiz is next (founder, 2026-11-20: it lives at the end of the lesson).
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Playable } from "@/lib/lessons/steps";
import { strategyQuiz } from "@/lib/student/quiz-routes";
import { Buddy } from "../HomeworkBuddy";
import { leaveStepBehind } from "../play/backCloses";
import { LessonText } from "./LessonText";
import { useSprings } from "./steps/kit";
import s from "./player.module.css";

export function LessonEnd({ lesson, onDone }: { lesson: Playable; onDone(): void }) {
  const { still, slide, pop } = useSprings();
  const [cheer, setCheer] = useState(0);
  const go = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    go.current?.focus({ preventScroll: true });
    // it lands first, then it cheers
    const t = window.setTimeout(() => setCheer(1), 420);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <motion.section
      className={`${s.card} ${s.end}`}
      aria-label="Lesson finished"
      initial={still ? false : { opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={slide}
    >
      <div className={s.endBody}>
        <Buddy size={130} narrow={124} cheer={cheer} feeling="idea" />
        <h2>You did it</h2>
        <ul>
          {lesson.parts.map((p, i) => (
            <motion.li
              key={p.id}
              initial={still ? false : { opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ ...slide, delay: still ? 0 : 0.18 + i * 0.07 }}
            >
              <motion.svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                aria-hidden="true"
                initial={still ? false : { scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ ...pop, delay: still ? 0 : 0.26 + i * 0.07 }}
              >
                <path d="M5 12.500l4.500 4.500L19 7.500" />
              </motion.svg>
              <LessonText text={p.title} />
            </motion.li>
          ))}
        </ul>
      </div>
      <div className={s.endFoot}>
        <button type="button" className={s.quiet} onClick={onDone}>
          Done
        </button>
        <Link
          ref={go}
          className={s.next}
          href={strategyQuiz(lesson.quizSkill).path}
          onClick={() => {
            // closing goes back over the lesson's own step, which took the way to the quiz back with it
            leaveStepBehind();
            onDone();
          }}
        >
          Strategy quiz
        </Link>
      </div>
    </motion.section>
  );
}
