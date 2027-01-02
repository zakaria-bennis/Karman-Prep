"use client";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./quiz-shell.module.css";
import { Divider, clampSplit } from "./Divider";
import { useLeadDrop } from "./use-lead-drop";
import { useAnswerInView } from "./use-answer-in-view";
import { InkLayer } from "./InkLayer";
import { AnnotationLayer } from "./AnnotationLayer";
import { MarkLayer } from "./explain/MarkLayer";
import { HintMarks } from "./hints/HintMarks";
import { DUR, useShellMotion } from "./motion";
import type { QuizLayout } from "./use-quiz-layout";

/** Where the divider was left stays for the rest of this visit (sessionStorage), on every
 *  question (founder, 2026-12-09). */
const SPLIT_KEY = "karman:quiz-split";
function storedSplit(): number {
  if (typeof window === "undefined") return 0.5;
  try {
    const v = window.sessionStorage.getItem(SPLIT_KEY);
    return v === null ? 0.5 : clampSplit(Number(v));
  } catch {
    return 0.5;
  }
}

/** Passage and question panes for one question, in the layout for this device. */
export function QuestionArea({
  layout,
  twoPanes = layout === "wide",
  questionKey,
  direction,
  passage,
  question,
  wrap = (c) => c,
  aside = null,
  asideTop = null,
}: {
  layout: QuizLayout;
  /** The passage and the question stand side by side: on a wide screen, while both have room (use-panes.ts). */
  twoPanes?: boolean;
  questionKey: string;
  direction: 1 | -1;
  passage: ReactNode | null;
  question: ReactNode;
  /** Wraps one question's frame content (the calculator scope lives here). */
  wrap?: (content: ReactNode) => ReactNode;
  /** The explanation after a miss, on wide screens: the question moves left and this fills the
   *  right (founder, 2026-11-08). */
  aside?: ReactNode;
  /** The student is working through the explanation: on a phone or a tablet its top comes up to here (a
   *  share of the area), unless they have made it taller themselves. */
  asideTop?: number | null;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [split, setSplitState] = useState(0.5);
  // read after mount, so the server's page and the first paint agree
  useLayoutEffect(() => setSplitState(storedSplit()), []);
  const setSplit = (next: number) => {
    setSplitState(next);
    try {
      window.sessionStorage.setItem(SPLIT_KEY, String(next));
    } catch {
      // private mode: the split still moves, it just is not kept
    }
  };
  // On a phone or a tablet the explanation comes up from the bottom to just under the answers,
  // never less than a quarter of the screen (founder, 2026-11-17), and the line between the two
  // can be dragged. `rise` is where the explanation's top sits, as a share of the area.
  const stacked = layout !== "wide" && !!aside;
  const [rise, setRise] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!stacked) return setRise(null);
    const box = area.current;
    const column = box?.querySelector<HTMLElement>("[data-quiz-column]");
    if (!box || !column) return setRise(0.5);
    const top = box.getBoundingClientRect().top;
    const room = layout === "medium" ? 32 : 14;
    const under = (column.getBoundingClientRect().bottom - top + room) / box.clientHeight;
    setRise(Math.min(0.75, Math.max(0.3, under)));
  }, [stacked, questionKey, layout]);
  // moved for the student it glides; under their finger it keeps up with it
  const [gliding, setGliding] = useState(false);
  useEffect(() => {
    if (!stacked || asideTop === null) return;
    setGliding(true);
    setRise((r) => (r === null ? r : Math.min(r, asideTop)));
  }, [stacked, asideTop]);
  const drag = useRef<{ from: number; at: number } | null>(null);
  const grab = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setGliding(false);
    drag.current = { from: e.clientY, at: rise ?? 0.5 };
  };
  const pull = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const box = area.current;
    if (!d || !box) return;
    setRise(Math.min(0.8, Math.max(0.2, d.at + (e.clientY - d.from) / box.clientHeight)));
  };
  const drop = () => {
    drag.current = null;
  };
  const share = stacked ? (rise ?? 0.5) : null;
  const { reduced } = useShellMotion();
  // Two panes side by side only on a wide screen (a computer, or a tablet held sideways); a phone
  // and a tablet held upright show one pane, the passage above the question (founder, 2026-12-03).
  const split2 = !!passage && twoPanes;
  useLeadDrop(area, split2, [questionKey, split, !!aside]);
  useAnswerInView(area, questionKey, !split2 && layout === "wide" && !!aside, reduced);

  const passagePane = passage && (
    <div data-quiz-pane="passage" className={styles.pane}>
      <div className={styles.passageText}>{passage}</div>
      <MarkLayer />
      <HintMarks />
      <AnnotationLayer />
      <InkLayer pane="passage" />
    </div>
  );
  const questionPane = (
    <div data-quiz-pane="question" className={styles.pane}>
      <div data-quiz-column className={styles.column}>
        {question}
      </div>
      <MarkLayer />
      <HintMarks />
      <AnnotationLayer />
      <InkLayer pane="question" />
    </div>
  );

  // Leaving slides out the way you travel with a slight tilt; arriving staggers in.
  const variants = {
    enter: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: 40 * d }),
    centre: { opacity: 1, x: 0, rotate: 0, scale: 1 },
    exit: (d: number) =>
      reduced ? { opacity: 0 } : { opacity: 0, x: -40 * d, rotate: -0.6 * d, scale: 0.98 },
  };

  return (
    <div
      ref={area}
      className={`${styles.area} ${styles[layout]} ${split2 ? styles.split : ""}`}
      data-aside={aside ? "" : undefined}
      data-gliding={gliding || undefined}
    >
      <AnimatePresence initial={false} custom={direction} mode="popLayout">
        <motion.div
          key={questionKey}
          data-quiz-split-frame
          className={styles.frame}
          style={
            {
              "--split": `${split * 100}%`,
              ...(share === null ? {} : { bottom: `${(1 - share) * 100}%` }),
            } as React.CSSProperties
          }
          custom={direction}
          variants={variants}
          initial="enter"
          animate="centre"
          exit="exit"
          transition={{ duration: reduced ? DUR.fast : DUR.base, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <Presence>
            {wrap(
              split2 ? (
                <>
                  <div data-quiz-scroll className={styles.scroll}>
                    <div data-quiz-page="left" className={styles.page}>
                      {passagePane}
                    </div>
                  </div>
                  <Divider fraction={split} onChange={setSplit} />
                  <div data-quiz-scroll className={styles.scroll}>
                    <div data-quiz-page="right" className={styles.page}>
                      {questionPane}
                    </div>
                  </div>
                </>
              ) : (
                <div data-quiz-scroll className={styles.scroll}>
                  <div data-quiz-page="one" className={styles.page}>
                    {passagePane}
                    {questionPane}
                  </div>
                </div>
              )
            )}
          </Presence>
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {aside && (
          <motion.aside
            key={`aside-${questionKey}`}
            data-quiz-scroll
            // the pane scrolls: what glides inside it (the steps' glass) is measured with its scroll
            layoutScroll
            className={styles.aside}
            style={share === null ? undefined : { top: `calc(${share * 100}% + 3px)` }}
            initial={
              reduced
                ? { opacity: 0 }
                : layout === "wide"
                  ? { opacity: 0, x: 60 }
                  : { opacity: 0, y: 80 }
            }
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : layout === "wide"
                  ? { opacity: 0, x: 60 }
                  : { opacity: 0, y: 80 }
            }
            transition={{ duration: reduced ? DUR.fast : 0.42, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {stacked && (
              // the line between the question and its explanation: dragged, it moves both
              <button
                type="button"
                className={styles.asideGrip}
                aria-label="Drag to make the explanation taller or shorter"
                onPointerDown={grab}
                onPointerMove={pull}
                onPointerUp={drop}
                onPointerCancel={drop}
              />
            )}
            {aside}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The question that is leaving is inert and hidden from assistive technology while it animates out. */
function Presence({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <div
      data-quiz-frame
      data-exiting={present ? undefined : "true"}
      inert={!present}
      aria-hidden={present ? undefined : true}
      style={{ display: "contents" }}
    >
      {children}
    </div>
  );
}
