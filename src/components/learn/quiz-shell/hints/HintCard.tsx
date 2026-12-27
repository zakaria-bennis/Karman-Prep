"use client";
// The hints a student has opened, under the answers (founder, 2026-12-25): yellow glass that takes in the
// lamp's light from where it arrives, then keeps it going round its edge.
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import MathText from "../../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { useGlow } from "./use-glow";
import type { Hints } from "./use-hints";
import styles from "./hints.module.css";

/** The soft edge of the light as it opens the card (hints.module.css has the same length). */
const SOFT = 120;
const EASE = [0.16, 1, 0.3, 1] as const;

export function HintCard({ hints }: { hints: Hints }) {
  const { open, lit, seen, still, reached } = hints;
  const card = useRef<HTMLElement>(null);
  const count = open.length;
  const on = lit.n > 0;
  // those open already when this came on screen (a reload, a question gone back to) do not play again
  const [first] = useState(seen);
  useGlow({ run: !still && count > first ? count : 0, card, onArrive: reached });

  useEffect(() => {
    if (count <= first) return;
    const show = () =>
      card.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    show();
    // without the lamp's light nothing else would tell that this one was seen
    if (still) reached({ x: 0, y: 0 });
    // once more when the new line has opened to its full height
    const wait = setTimeout(show, 380);
    return () => clearTimeout(wait);
    // `reached` is new on every render; what it does is not
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, first, still]);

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
    if (!el.animate) return;
    el.dataset.opening = "";
    const opening = el.animate([{ "--hint-open": "0px" }, { "--hint-open": `${far}px` }], {
      duration: 720,
      easing: "cubic-bezier(0.3, 0.6, 0.3, 1)",
    });
    const done = () => delete el.dataset.opening;
    opening.finished.then(done, done);
    // only when the card itself lights; later hints find it lit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  return (
    <section
      ref={card}
      id="quiz-hint"
      className={styles.card}
      data-lit={on || undefined}
      data-soft={still || undefined}
      aria-label={count > 1 ? "Hints" : "Hint"}
    >
      {on && (
        <i
          className={styles.orbit}
          data-new={!first && !still ? "" : undefined}
          data-still={still || undefined}
          style={{ animationDelay: `${-turn * 5}s, 0.5s` }}
          aria-hidden="true"
        >
          <b />
        </i>
      )}
      {!still && lit.n > first && (
        <i
          key={lit.n}
          className={styles.wash}
          style={{ "--x": `${lit.x}px`, "--y": `${lit.y}px` } as React.CSSProperties}
          aria-hidden="true"
        />
      )}
      <h3>{count > 1 ? "Hints" : "Hint"}</h3>
      <ol>
        {open.map((h, i) => (
          <motion.li
            key={i}
            data-lit={i < lit.n || undefined}
            aria-current={i === count - 1 ? "step" : undefined}
            initial={still || i === 0 || i < first ? false : { height: 0 }}
            animate={{ height: "auto" }}
            transition={{ duration: 0.34, ease: EASE }}
          >
            <p role="status">
              <MathText text={raisePowers(h.say)} />
            </p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
