"use client";

import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import MathText from "@/components/learn/MathText";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import shell from "@/components/learn/quiz-shell/quiz-shell.module.css";
import { modeFor } from "@/lib/quiz/mode";
import { useKeptMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { sampleQuestion, type LayoutSample } from "../explanation-layouts/sample";
import { LAYOUT_SAMPLES } from "../explanation-layouts/samples";
import systems from "../explanation-layouts/skills/m-solving-systems.json";
import { Focus, type Mark, type Spot } from "./Focus";
import styles from "./looks.module.css";

// Three hints under the answers, on yellow glass with the level check's light round it (founder,
// 2026-12-25), and two ways to highlight the words each hint is about: ?mark=glow|line, ?q=word|math

type Hint = { say: string; spots: Spot[] };
const HINTS: Record<"word" | "math", Hint[]> = {
  word: [
    {
      say: "The blank describes the method the ant uses to get home. The colon after the blank means the rest of the sentence explains the missing word.",
      spots: [{ in: "text", words: "The method is remarkably", blank: true }],
    },
    {
      say: "Even after several hundred yards, the ant ends up within a few inches of its nest. Decide what that says about the ant's method.",
      spots: [{ in: "text", words: "the ant rarely misses its nest by more than a few inches" }],
    },
    {
      say: "The blank needs a word for hitting a target almost every time. Say your own word first, then pick the choice that means the same.",
      spots: [
        { in: "text", words: "remarkably", blank: true },
        { in: "text", words: "the ant rarely misses its nest" },
      ],
    },
  ],
  math: [
    {
      say: "The question asks for the sum \\(x + y\\), not for \\(x\\) or \\(y\\) alone. You may not need to solve for each letter.",
      spots: [{ in: "question", words: "value of x+y" }],
    },
    {
      say: "Count the letters across both equations: \\(7x\\) and \\(x\\) make \\(8x\\), and \\(2y\\) and \\(6y\\) make \\(8y\\).",
      spots: [
        { in: "question", words: "7x+2y=40" },
        { in: "question", words: "x+6y=24" },
      ],
    },
    {
      say: "Add the left sides and add the right sides. Both letters now have the same number in front, so one division leaves \\(x + y\\).",
      spots: [
        { in: "question", words: "7x+2y=40" },
        { in: "question", words: "x+6y=24" },
      ],
    },
  ],
};
const SAMPLES = { word: LAYOUT_SAMPLES.word, math: systems as unknown as LayoutSample };
const NONE = {};

type Props = { mark: Mark; sample: "word" | "math"; start: number };

export default function HintLooks({ mark, sample, start }: Props) {
  useKeptMode();
  const mounted = useMounted();
  const [n, setN] = useState(start);
  const [place, setPlace] = useState<Element | null>(null);
  const hints = HINTS[sample];
  const s = SAMPLES[sample];
  const [questions] = useState(() => [{ ...sampleQuestion(sample, s), hint: hints[0].say }]);

  useEffect(() => {
    if (!mounted) return;
    const find = () => {
      const button = document.querySelector('[aria-controls="quiz-hint"]');
      const choices = document.querySelector('[class*="__choices"]');
      if (button && choices) setPlace(choices.parentElement);
      return !!(button && choices);
    };
    if (find()) return;
    const wait = setInterval(() => find() && clearInterval(wait), 100);
    return () => clearInterval(wait);
  }, [mounted]);

  useEffect(() => {
    const button = document.querySelector<HTMLElement>('[aria-controls="quiz-hint"]');
    if (!place || !button) return;
    const more = () => setN((now) => Math.min(3, now + 1));
    button.addEventListener("click", more);
    const word = button.querySelector(`.${shell.barWord}`);
    // a phone's bar has room for one word beside its dots
    if (word && innerWidth > 700) word.textContent = n ? "Next hint" : "Hint";
    if (n === 3) button.setAttribute("disabled", "");
    return () => button.removeEventListener("click", more);
  }, [place, n]);

  if (!mounted) return null;
  return (
    <div className={`kp-shell ${portalFontVars} ${styles.mock}`}>
      <QuizShell
        mode={modeFor("skill", { hasTutor: false })}
        questions={questions}
        total={8}
        attemptKey={`hint-looks-${sample}`}
        index={0}
        section={sample === "math" ? "Systems of equations" : "Precise word choice"}
        hasCalculator={sample === "math"}
        reviews={NONE}
        onNavigate={() => {}}
        onExit={() => {}}
        onSubmit={() => {}}
        onFinish={() => {}}
      />
      {place && n > 0 && <Focus key={n} spots={hints[n - 1].spots} mark={mark} />}
      {place && createPortal(<Hints hints={hints.slice(0, n)} />, place)}
    </div>
  );
}

const EASE = [0.16, 1, 0.3, 1] as const;

function Hints({ hints }: { hints: Hint[] }) {
  const still = useReducedMotion();
  const card = useRef<HTMLElement>(null);
  const count = hints.length;
  useEffect(() => {
    if (!count) return;
    // The newest hint is brought into sight. Where its words and the hint do not fit on one screen (a
    // phone), the words are shown first, then the hint; a touch of the page stops that at once.
    const to = (el: Element | null | undefined, block: ScrollLogicalPosition) =>
      el?.scrollIntoView({ block, behavior: still ? "auto" : "smooth" });
    const page = card.current?.closest("[data-quiz-scroll]");
    const waits: ReturnType<typeof setTimeout>[] = [];
    const show = () => {
      const at = card.current;
      const words = document.querySelector("[data-hint-focus] i");
      if (!at) return;
      // the card is still opening: its height is counted from what is written on it
      const tall = [...at.querySelectorAll("p")].reduce((sum, p) => sum + p.offsetHeight, 64);
      const apart =
        !still &&
        !!page?.contains(words) &&
        at.getBoundingClientRect().top + tall - words!.getBoundingClientRect().top >
          page.clientHeight - 30;
      if (apart) to(words, "center");
      waits.push(setTimeout(() => to(card.current, "nearest"), apart ? 2000 : still ? 0 : 420));
    };
    waits.push(setTimeout(show, 80));
    const stop = () => waits.forEach(clearTimeout);
    page?.addEventListener("pointerdown", stop, { once: true });
    page?.addEventListener("wheel", stop, { once: true, passive: true });
    return () => {
      stop();
      page?.removeEventListener("pointerdown", stop);
      page?.removeEventListener("wheel", stop);
    };
  }, [count, still]);
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.section
          ref={card}
          className={styles.card}
          aria-label="Hints"
          initial={still ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: still ? 0.15 : 0.5, ease: EASE }}
        >
          <i className={styles.orbit} aria-hidden="true">
            <b />
          </i>
          <h3>{count > 1 ? "Hints" : "Hint"}</h3>
          <ol>
            {hints.map((h, i) => (
              <motion.li
                key={h.say}
                aria-current={i === count - 1 ? "step" : undefined}
                initial={still || i === 0 ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                transition={{ duration: 0.42, ease: EASE }}
              >
                <p role="status">
                  <MathText text={h.say} />
                </p>
              </motion.li>
            ))}
          </ol>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
