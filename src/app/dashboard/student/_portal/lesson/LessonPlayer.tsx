"use client";

// A lesson, played over the page it was opened from (founder, 2026-12-22: lessons are done, not read). One
// step on the screen at a time, on one pane of glass, with the portal out of focus behind it, as the quiz's
// placards are. A step says one short thing and asks for one move; it answers at once, then Next. The place
// is kept after every step, so closing it, or losing the page, loses nothing.
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBackCloses } from "../play/backCloses";
import { portalFontVars } from "@/components/portal/fonts";
import { partsDone, placeOf, startAt, stepsOf } from "@/lib/lessons/place";
import type { Playable, Step } from "@/lib/lessons/steps";
import type { Rich } from "@/lib/lessons/types";
import { holdFocus } from "../play/hold-focus";
import { SLIDE_OVER } from "../shellMotion";
import { LessonEnd } from "./LessonEnd";
import { LessonText } from "./LessonText";
import { useLessons } from "./lessonStore";
import { useKeepsPlace } from "./useKeepsPlace";
import { Build } from "./steps/Build";
import { Choose } from "./steps/Choose";
import { Fill } from "./steps/Fill";
import { useSprings, type StepProps } from "./steps/kit";
import { Move } from "./steps/Move";
import { Place } from "./steps/Place";
import { Sort } from "./steps/Sort";
import { Tap } from "./steps/Tap";
import { Try } from "./steps/Try";
import { Work } from "./steps/Work";
import s from "./player.module.css";

type Said = { tone: "right" | "wrong" | "say"; text: Rich } | null;

function Doing({
  step,
  ...on
}: Omit<StepProps<never>, "step"> & { step: Exclude<Step, { do: "try" }> }) {
  switch (step.do) {
    case "fill":
      return <Fill step={step} {...on} />;
    case "place":
      return <Place step={step} {...on} />;
    case "tap":
      return <Tap step={step} {...on} />;
    case "choose":
      return <Choose step={step} {...on} />;
    case "sort":
      return <Sort step={step} {...on} />;
    case "build":
      return <Build step={step} {...on} />;
    case "work":
      return <Work step={step} {...on} />;
    case "move":
      return <Move step={step} {...on} />;
  }
}

function Mark({ right }: { right: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d={right ? "M5 12.500l4.500 4.500L19 7.500" : "M7 7l10 10M17 7L7 17"} />
    </svg>
  );
}

/** The same turn of the page with nothing moving. */
const CUT = {
  from: { opacity: 0 },
  here: { opacity: 1, transition: { duration: 0 } },
  gone: { opacity: 0, transition: { duration: 0 } },
};

/** One step on its pane. It is made anew for each step, so every step starts clean. */
function Card({
  step,
  dir,
  before,
  last,
  onNext,
  onBack,
  onMiss,
}: {
  step: Step;
  dir: number;
  /** Done on an earlier visit: Next is there from the start. */
  before: boolean;
  last: boolean;
  onNext(): void;
  /** Null on the first step. */
  onBack: (() => void) | null;
  /** A `try` was missed. */
  onMiss(): void;
}) {
  const { still, pop } = useSprings();
  const name = useId();
  const [said, setSaid] = useState<Said>(null);
  const [done, setDone] = useState(false);
  const card = useRef<HTMLElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const piece = useRef<HTMLDivElement>(null);
  useKeepsPlace(card, piece);
  const open = done || before;

  // the keyboard starts at the top of the step, and lands on Next when it is done
  useEffect(() => card.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (done) next.current?.focus({ preventScroll: true });
  }, [done]);

  const on = {
    right: (text?: Rich) => {
      setDone(true);
      setSaid(step.do === "try" ? null : { tone: "right", text: text ?? step.why });
    },
    wrong: (text: Rich) => setSaid({ tone: "wrong", text }),
    say: (text: Rich) => setSaid(text ? { tone: "say", text } : null),
  };
  return (
    <motion.section
      ref={card}
      className={s.card}
      tabIndex={-1}
      aria-labelledby={name}
      custom={dir}
      variants={still ? CUT : SLIDE_OVER}
      initial="from"
      animate="here"
      exit="gone"
    >
      <motion.div layoutScroll className={s.scroll} data-try={step.do === "try" || undefined}>
        {step.do === "try" ? (
          <>
            <h2 id={name} className={s.own}>
              Your turn
            </h2>
            <Try
              q={step.q}
              onPick={(ok) => {
                if (!ok) onMiss();
                on.right();
              }}
            />
          </>
        ) : (
          <>
            <h2 id={name} className={s.say}>
              <LessonText text={step.say} />
            </h2>
            {step.ask && (
              <p className={s.ask}>
                <LessonText text={step.ask} />
              </p>
            )}
            <div ref={piece} className={s.piece}>
              <Doing step={step} {...on} />
            </div>
          </>
        )}
      </motion.div>
      <footer className={s.foot} data-bare={(step.do === "try" && !open) || undefined}>
        <p className={s.said} data-tone={said?.tone} role="status">
          <AnimatePresence mode="popLayout" initial={false}>
            {said && (
              <motion.span
                key={said.text}
                initial={still ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: still ? 0 : 0.1 } }}
                transition={pop}
              >
                {said.tone !== "say" && (
                  <>
                    <Mark right={said.tone === "right"} />
                    <span className="sr-only">
                      {said.tone === "right" ? "Right. " : "Not right. "}
                    </span>
                  </>
                )}
                <LessonText text={said.text} />
              </motion.span>
            )}
          </AnimatePresence>
        </p>
        <button
          type="button"
          className={s.back}
          aria-label="Back"
          disabled={!onBack}
          onClick={() => onBack?.()}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M14.500 6.500L9 12l5.500 5.500" />
          </svg>
        </button>
        <motion.button
          ref={next}
          type="button"
          className={s.next}
          inert={!open}
          initial={false}
          animate={
            open
              ? { opacity: 1, scale: 1, y: 0 }
              : { opacity: 0, scale: still ? 1 : 0.9, y: still ? 0 : 8 }
          }
          whileTap={still ? undefined : { scale: 0.96 }}
          transition={open ? pop : { duration: 0 }}
          onClick={onNext}
        >
          {last ? "Finish" : "Next"}
        </motion.button>
      </footer>
    </motion.section>
  );
}

export function LessonPlayer({
  lesson,
  part,
  onClose,
}: {
  lesson: Playable;
  /** Opened at this part, from the lesson's list. */
  part?: string;
  /** `finished`: they reached the end. */
  onClose(finished: boolean): void;
}) {
  const { slide } = useSprings();
  const { all, keep } = useLessons();
  const steps = useMemo(() => stepsOf(lesson.parts), [lesson.parts]);
  const [mine] = useState(() => all[lesson.id] ?? { place: null, parts: [], done: false });
  const [at, setAt] = useState(() => {
    const asked = part ? steps.findIndex((x) => x.part.id === part) : -1;
    return asked >= 0 ? asked : startAt(lesson.parts, mine, partsDone(all));
  });
  /** The furthest step reached: those before it are done. */
  const [far, setFar] = useState(at);
  const [parts, setParts] = useState<string[]>(mine.parts);
  const [dir, setDir] = useState(1);
  /** The second question after a miss, on the same step. */
  const [twin, setTwin] = useState(false);
  const missed = useRef(false);
  const [ended, setEnded] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  // what opened it has the keyboard back as it closes: the first step holds it before the page behind is shut off
  const [from] = useState(() => document.activeElement as HTMLElement | null);

  const now = steps[at];
  const close = useCallback(() => onClose(ended), [onClose, ended]);
  const latest = useRef(close);
  latest.current = close;
  // the browser's Back closes the lesson, as it does a quiz: it left the portal, or the page under the lesson
  useBackCloses(() => latest.current());

  // the portal waits behind it, out of reach, and does not scroll
  useEffect(() => {
    if (!host) return;
    const doc = document.documentElement;
    doc.setAttribute("data-quiz-up", "");
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const release = holdFocus(layer.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      doc.removeAttribute("data-quiz-up");
      document.body.style.overflow = overflow;
      release();
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, [host, from]);

  const next = () => {
    if (now.step.do === "try" && now.step.twin && missed.current && !twin) {
      missed.current = false;
      setDir(1);
      setTwin(true);
      return;
    }
    missed.current = false;
    setTwin(false);
    setDir(1);
    const closes = now.s === now.part.steps.length - 1;
    const through = closes ? [...new Set([...parts, now.part.id])] : parts;
    setParts(through);
    const to = steps[at + 1];
    if (!to) {
      keep(lesson.id, { place: null, parts: through, done: true });
      return setEnded(true);
    }
    setAt(at + 1);
    setFar((f) => Math.max(f, at + 1));
    keep(lesson.id, { place: placeOf(to.part.id, to.s), parts: through, done: mine.done });
  };
  const back = () => {
    missed.current = false;
    setDir(-1);
    if (twin) return setTwin(false);
    setAt(at - 1);
  };

  if (!host) return null;
  const shown: Step =
    twin && now.step.do === "try" && now.step.twin ? { do: "try", q: now.step.twin } : now.step;
  return createPortal(
    <div
      ref={layer}
      className={`${portalFontVars} ${s.layer}`}
      role="dialog"
      aria-modal="true"
      aria-label={lesson.name}
      tabIndex={-1}
    >
      <header className={s.top}>
        <button type="button" className={s.close} aria-label="Close" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
        <div className={s.where}>
          <p>{lesson.name}</p>
          <span
            className={s.bar}
            role="progressbar"
            aria-label="Lesson"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={ended ? steps.length : at}
          >
            <motion.i
              initial={false}
              animate={{ scaleX: ended ? 1 : (at + (twin ? 0.5 : 0)) / steps.length }}
              transition={slide}
            />
          </span>
        </div>
      </header>
      <main className={s.stage}>
        <AnimatePresence custom={dir}>
          {ended ? (
            <LessonEnd key="end" lesson={lesson} onDone={() => onClose(true)} />
          ) : (
            <Card
              key={`${at}${twin ? "b" : ""}`}
              step={shown}
              dir={dir}
              before={at < far}
              last={at === steps.length - 1 && !(now.step.do === "try" && now.step.twin && !twin)}
              onNext={next}
              onBack={at > 0 || twin ? back : null}
              onMiss={() => (missed.current = true)}
            />
          )}
        </AnimatePresence>
      </main>
    </div>,
    host
  );
}
