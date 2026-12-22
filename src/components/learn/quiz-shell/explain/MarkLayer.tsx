"use client";
// The explanation's marks on the question itself: the exact words that settle it, lit in the passage,
// and the table's cells or the graph's bars it reads. They are painted behind the text, like the
// highlighter's (AnnotationLayer.tsx), a line at a time as a marker would. While the full steps are open
// the current step's marks stand out and the others wait.
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShellMotion } from "../motion";
import { useExplained } from "./explained";
import { valueBoxes, wordBoxes, type Box } from "./lit-places";
import styles from "./marks.module.css";
import { whenMoved } from "./when-moved";

type Lit = { key: string; quote: string | null; stop: number | null; cell: boolean; boxes: Box[] };

export function MarkLayer() {
  const explained = useExplained();
  const holder = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState<Lit[]>([]);
  const [tick, setTick] = useState(0);
  const { reduced } = useShellMotion();
  const pane = () => holder.current?.parentElement ?? null;
  const view = explained?.view;

  useLayoutEffect(() => {
    const el = pane();
    if (el && view) return whenMoved(el, holder.current, () => setTick((t) => t + 1));
  }, [view]);

  useLayoutEffect(() => {
    const el = pane();
    if (!el || !explained) return setLit([]);
    const { view: v, q, correct } = explained;
    setLit(
      [
        ...v.words.map((w, i) => ({
          key: `w${i}`,
          quote: w.quote,
          stop: w.stop,
          cell: false,
          boxes: wordBoxes(el, w, correct),
        })),
        ...v.values.map((value, i) => ({
          key: `v${i}`,
          quote: null,
          stop: value.stop,
          cell: true,
          boxes: valueBoxes(el, q, value),
        })),
      ].filter((m) => m.boxes.length)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- where things are, not which step is on
  }, [view, tick]);

  // The words of the step a student moves to, or of the quote they press, are brought into sight.
  const stop = explained?.stop ?? null;
  const asked = explained?.asked ?? null;
  const last = useRef({ stop, asked });
  useEffect(() => {
    const before = last.current;
    last.current = { stop, asked };
    if (before.stop === stop && before.asked === asked) return;
    const quote = asked !== before.asked ? asked?.quote : undefined;
    // on one page with its explanation, moving to a step must not carry the student away from it
    const page = holder.current?.closest("[data-quiz-scroll]");
    const apart = !!page && !page.querySelector('[data-ink-block="explanation"]');
    if (!quote && !apart) return;
    const at = lit.findIndex((m) =>
      quote ? m.quote?.startsWith(quote) : stop !== null && m.stop === stop
    );
    if (at < 0) return;
    holder.current
      ?.querySelector(`[data-lit="${lit[at].key}"]`)
      ?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [stop, asked, lit, reduced]);

  const anyHere = lit.some((m) => m.stop !== null && m.stop === stop);
  const marks = (over: boolean) =>
    lit.map((m) =>
      m.boxes.map(({ over: bar = false, ...b }, i) =>
        bar !== over ? null : (
          <motion.span
            // a quote pressed again is drawn again
            key={`${m.key}-${i}-${asked && m.quote?.startsWith(asked.quote) ? asked.n : 0}`}
            data-lit={m.key}
            className={bar ? styles.bar : m.cell ? styles.cell : styles.words}
            style={
              m.cell ? b : { left: b.left - 2, top: b.top, width: b.width + 4, height: b.height }
            }
            initial={
              reduced ? false : bar ? { scaleY: 0 } : m.cell ? { opacity: 0 } : { scaleX: 0 }
            }
            // while a step is being read, its own marks are the bright ones
            animate={{ opacity: anyHere && m.stop !== stop ? 0.35 : 1, scaleX: 1, scaleY: 1 }}
            transition={{ duration: 0.3, delay: 0.12 + i * 0.09, ease: [0.16, 1, 0.3, 1] }}
          />
        )
      )
    );
  return (
    <div
      ref={holder}
      className={styles.holder}
      data-explanation-marks={lit.length}
      aria-hidden="true"
    >
      <div className={styles.layer}>{marks(false)}</div>
      <div className={`${styles.layer} ${styles.over}`}>{marks(true)}</div>
    </div>
  );
}
