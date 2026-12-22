"use client";
// The full explanation, in its own words, opened in place under the short view. Every step is there to
// read at once; a pane of glass rests on one of them and moves on with Next, Back or a press, and the
// words that step points at stand out in the passage.
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useId, useRef, type ReactNode } from "react";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import type { LitWords, Stop } from "@/lib/explanations/view";
import MathText from "../../MathText";
import { ChevronIcon } from "../icons";
import { useShellMotion } from "../motion";
import styles from "./explain.module.css";
import { useStepView } from "./use-step-view";
import { Words } from "./Words";

/** A boxed answer's TeX, with no \( \) of its own. */
const BARE_TEX = /^(?!.*(?:\\\(|\$)).*[\\^_{}]/;

function StopText({ s, lit }: { s: Stop; lit: readonly LitWords[] }) {
  const answer = s.label === "Answer";
  return (
    <>
      {s.label && <b className={styles.name}>{s.label}</b>}
      {s.text && (
        <span className={answer ? styles.answered : undefined}>
          {s.lead > 0 && (
            <strong>
              <MathText text={s.text.slice(0, s.lead)} />
            </strong>
          )}
          <Words
            text={answer && BARE_TEX.test(s.text) ? `\\(${s.text}\\)` : s.text.slice(s.lead)}
            lit={lit}
          />
        </span>
      )}
      {s.math.map((tex, i) => (
        <span key={i} className={styles.display}>
          <MathText text={`$$${tex}$$`} />
        </span>
      ))}
      {s.bullets.length > 0 && (
        <span className={styles.bullets} role="list">
          {s.bullets.map((b, i) => (
            <span key={i} role="listitem">
              <Words text={b} />
            </span>
          ))}
        </span>
      )}
    </>
  );
}

export function Walk({
  name,
  stops,
  words = [],
  figure,
  open,
  stop,
  onOpen,
  onStop,
}: {
  /** What the button says: "Step by step", "By hand", "On the calculator". */
  name: string;
  stops: readonly Stop[];
  words?: readonly LitWords[];
  /** A figure that builds with the steps: it stays at the top of the pane while they are read. */
  figure?: ReactNode;
  open: boolean;
  stop: number;
  onOpen(open: boolean): void;
  onStop(stop: number): void;
}) {
  const { reduced } = useShellMotion();
  const id = useId();
  const last = stops.length - 1;
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const move = useRef<HTMLDivElement>(null);
  useStepView({ figure: top, list, move }, { open, stop, reduced: Boolean(reduced) });
  // opened, the first step is in sight; a figure that builds needs the room, so with one the steps come up
  // to the top of the pane
  const toggle = () => {
    onOpen(!open);
    if (open) return;
    requestAnimationFrame(() => {
      const at = figure ? root.current : list.current?.querySelector("[aria-current]");
      at?.scrollIntoView?.({
        block: figure ? "start" : "nearest",
        behavior: reduced ? "auto" : "smooth",
      });
    });
  };
  return (
    <div ref={root} className={styles.walk} data-open={open || undefined}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={`${id}-steps`}
        onClick={toggle}
      >
        <span>{name}</span>
        <span className={styles.chevron}>
          <ChevronIcon size={18} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-steps`}
            className={styles.steps}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: open ? 0.22 : 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {figure && (
              <div ref={top} className={styles.building}>
                {figure}
              </div>
            )}
            <LayoutGroup id={id}>
              <ol ref={list}>
                {stops.map((s, i) => (
                  <motion.li
                    key={i}
                    initial={reduced ? false : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {i === stop && (
                      <motion.span
                        layoutId={`${id}-lens`}
                        className={styles.lens}
                        style={{ borderRadius: 10 }}
                        transition={reduced ? STILL : SLIDE}
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      aria-current={i === stop ? "step" : undefined}
                      onClick={() => onStop(i)}
                    >
                      {s.n !== null && <i aria-label={`Step ${s.n}`}>{s.n}</i>}
                      <span className={styles.body}>
                        <StopText s={s} lit={words} />
                      </span>
                    </button>
                  </motion.li>
                ))}
              </ol>
              {last > 0 && (
                <div ref={move} className={`${styles.move} ${styles.foot}`}>
                  <button type="button" disabled={stop === 0} onClick={() => onStop(stop - 1)}>
                    <ChevronIcon dir="left" size={18} />
                    <span>Back</span>
                  </button>
                  <button type="button" disabled={stop === last} onClick={() => onStop(stop + 1)}>
                    <span>Next step</span>
                    <ChevronIcon size={18} />
                  </button>
                </div>
              )}
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
