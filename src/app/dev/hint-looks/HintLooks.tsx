"use client";

import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import MathText from "@/components/learn/MathText";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { useKeptMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { sampleQuestion, type LayoutSample } from "../explanation-layouts/sample";
import { LAYOUT_SAMPLES } from "../explanation-layouts/samples";
import systems from "../explanation-layouts/skills/m-solving-systems.json";
import { Focus, type Spot } from "./Focus";
import { PullBulb } from "./PullBulb";
import { Glow, type Touch } from "./Glow";
import styles from "./looks.module.css";

// Three hints under the answers, on yellow glass with the level check's light round it, and the words each
// one is about highlighted on the question. A pull of the cord lights the bulb on the Hint button, and part of the
// screen with it; the hint draws that light in, and it goes on round the hint (founder, 2026-12-25). ?q=word|math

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

type Props = { sample: "word" | "math"; start: number };

export default function HintLooks({ sample, start }: Props) {
  useKeptMode();
  const mounted = useMounted();
  const still = !!useReducedMotion();
  // how many hints were asked for, and how many the light has reached
  const [n, setN] = useState(start);
  const [lit, setLit] = useState<Lit>({ n: start, x: 0, y: 0 });
  const [at, setAt] = useState<{ button: HTMLElement; place: Element } | null>(null);
  const card = useRef<HTMLElement>(null);
  const hints = HINTS[sample];
  const s = SAMPLES[sample];
  const [questions] = useState(() => [{ ...sampleQuestion(sample, s), hint: hints[0].say }]);

  useEffect(() => {
    if (!mounted) return;
    const find = () => {
      const button = document.querySelector<HTMLElement>('[aria-controls="quiz-hint"]');
      const place = document.querySelector('[class*="__choices"]')?.parentElement;
      if (button && place) setAt({ button, place });
      return !!(button && place);
    };
    if (find()) return;
    const wait = setInterval(() => find() && clearInterval(wait), 100);
    return () => clearInterval(wait);
  }, [mounted]);

  useEffect(() => {
    if (n === 3) at?.button.setAttribute("disabled", "");
  }, [at, n]);

  const light = () => {
    const next = Math.min(3, n + 1);
    setN(next);
    // pressed again before the light arrived: the hint it was going to is shown at once
    if (still) setLit({ n: next, x: 0, y: 0 });
    else if (lit.n < n) setLit((was) => ({ ...was, n }));
  };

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
      {lit.n > 0 && <Focus key={lit.n} spots={hints[lit.n - 1].spots} />}
      {at && <PullBulb button={at.button} lit={n > 0} still={still} onLight={light} />}
      {at &&
        n > 0 &&
        createPortal(
          <Hints card={card} hints={hints.slice(0, n)} lit={lit} still={still} />,
          at.place
        )}
      {!still && (
        <Glow
          run={n > start ? n : 0}
          card={() => card.current}
          onArrive={(touch) => setLit({ n, ...touch })}
        />
      )}
    </div>
  );
}

/** The soft edge of the light as it opens the card (looks.module.css has the same length). */
const SOFT = 120;
const EASE = [0.16, 1, 0.3, 1] as const;

type Lit = Touch & { n: number };
type HintsProps = { card: RefObject<HTMLElement>; hints: Hint[]; lit: Lit; still: boolean };

function Hints({ card, hints, lit, still }: HintsProps) {
  const count = hints.length;
  const on = lit.n > 0;
  const [first] = useState(lit.n);

  useEffect(() => {
    card.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    // once more when the new line has opened to its full height
    const wait = setTimeout(
      () => card.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" }),
      380
    );
    return () => clearTimeout(wait);
  }, [card, count, still]);

  // the light opens the card from where it touched it, then goes on round the edge from there
  const [turn, setTurn] = useState(0);
  useLayoutEffect(() => {
    const el = card.current;
    if (!on || still || first || !el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const { x, y } = lit;
    setTurn((Math.atan2(x - w / 2, h / 2 - y) / (2 * Math.PI) + 1) % 1);
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + SOFT;
    el.style.setProperty("--x", `${x}px`);
    el.style.setProperty("--y", `${y}px`);
    el.dataset.opening = "";
    const open = el.animate([{ "--hint-open": "0px" }, { "--hint-open": `${far}px` }], {
      duration: 720,
      easing: "cubic-bezier(0.3, 0.6, 0.3, 1)",
    });
    const done = () => delete el.dataset.opening;
    open.finished.then(done, done);
    // only when the card itself lights; later hints find it lit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  return (
    <section
      ref={card}
      className={styles.card}
      data-lit={on || undefined}
      data-soft={still || undefined}
      aria-label="Hints"
    >
      {on && (
        <i
          className={styles.orbit}
          data-new={!first && !still ? "" : undefined}
          style={{ animationDelay: `${-turn * 5}s, 0.5s` }}
          aria-hidden="true"
        >
          <b />
        </i>
      )}
      {lit.n > first && (
        <i
          key={lit.n}
          className={styles.wash}
          style={{ "--x": `${lit.x}px`, "--y": `${lit.y}px` } as React.CSSProperties}
          aria-hidden="true"
        />
      )}
      <h3>{count > 1 ? "Hints" : "Hint"}</h3>
      <ol>
        {hints.map((h, i) => (
          <motion.li
            key={h.say}
            data-lit={i < lit.n || undefined}
            aria-current={i === count - 1 ? "step" : undefined}
            initial={still || i === 0 ? false : { height: 0 }}
            animate={{ height: "auto" }}
            transition={{ duration: 0.34, ease: EASE }}
          >
            <p role="status">
              <MathText text={h.say} />
            </p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
