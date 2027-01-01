"use client";

// Cards, one at a time, into two trays: drag the card, tap a tray, or press the left or right arrow. The
// right tray takes it in and keeps it in sight; the wrong one hands it back.
import { AnimatePresence, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SortStep } from "@/lib/lessons/steps";
import { LessonText } from "../LessonText";
import { scattered } from "../words";
import { HOLD, feel, inWords, useLater, useSprings } from "./kit";
import type { StepProps } from "./kit";
import s from "./steps.module.css";

type Side = 0 | 1;

/** A tray with math on it or in it, in words: its name, then the cards it holds. */
function binWords(
  step: SortStep,
  cards: SortStep["cards"],
  bin: Side,
  n: number
): string | undefined {
  const all = [step.bins[bin], ...cards.slice(0, n).flatMap((c) => (c.bin === bin ? c.text : []))];
  return all.some((t) => t.includes("$")) ? all.map(inWords).join(", ") : undefined;
}

export function Sort({ step, right, wrong, say }: StepProps<SortStep>) {
  const { still, slide, pop } = useSprings();
  const later = useLater();
  const [n, setN] = useState(0);
  const [bad, setBad] = useState<Side | null>(null);
  /** The last card put wrong: nothing says "Right" beside it any more. */
  const [off, setOff] = useState(-1);
  /** The tray the card is being carried toward. */
  const [toward, setToward] = useState<Side | null>(null);
  const trays = useRef<(HTMLButtonElement | null)[]>([]);
  const card = useRef<HTMLDivElement>(null);
  /** How far the card has to fly to land, set just before it leaves. */
  const [fly, setFly] = useState({ x: 0, y: 0 });
  /** The last card has landed: the trays take the middle. */
  const [closed, setClosed] = useState(false);
  const x = useMotionValue(0);
  const tilt = useTransform(x, [-200, 200], [-7, 7]);
  // mixed: as written they went left, right, left, right in most lessons, and could be sorted unread
  const cards = useMemo(
    () =>
      scattered(step.cards.length, step.cards.map((c) => c.text).join()).map((i) => step.cards[i]),
    [step.cards]
  );
  const now = cards[n];
  const done = n >= cards.length;

  const put = (side: Side) => {
    if (done || bad !== null) return;
    setToward(null);
    if (now.bin !== side) {
      feel(false);
      setBad(side);
      setOff(n);
      wrong(now.no);
      later(HOLD, () => setBad(null));
      return;
    }
    feel(true);
    const [a, b] = [card.current, trays.current[side]].map((el) => el?.getBoundingClientRect());
    if (a && b)
      setFly({
        x: b.left + b.width / 2 - (a.left + a.width / 2),
        y: b.top + b.height / 2 - (a.top + a.height / 2),
      });
    if (n + 1 >= cards.length) {
      right();
      later(320, () => setClosed(true));
    } else say("");
    // the leaving card reads where to fly in the same render it leaves in
    window.requestAnimationFrame(() => setN(n + 1));
  };
  const latest = useRef(put);
  latest.current = put;
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      latest.current(e.key === "ArrowLeft" ? 0 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done]);

  /** The tray under a point, or the side the card has been pushed to. */
  const sideOf = (px: number, py: number, dx: number): Side | null => {
    for (const k of [0, 1] as const) {
      const b = trays.current[k]?.getBoundingClientRect();
      if (b && px > b.left && px < b.right && py > b.top - 24 && py < b.bottom) return k;
    }
    return dx < -90 ? 0 : dx > 90 ? 1 : null;
  };

  return (
    <div className={s.sort} data-closed={closed || undefined} data-text={!!step.text || undefined}>
      {step.text && (
        <p className={s.sentence} data-long>
          <LessonText text={step.text} />
        </p>
      )}
      {/* the next card, said in words: one that has gone into its tray is read there */}
      <p className="sr-only" role="status">
        {n > 0 && now && off !== n && (
          <>
            Right. Next: <LessonText text={now.text} />
          </>
        )}
      </p>
      <div className={s.deck}>
        <AnimatePresence custom={fly} mode="popLayout">
          {!done && (
            <motion.div
              key={n}
              ref={card}
              className={s.card}
              data-bad={bad !== null || undefined}
              style={{ x, rotate: still ? 0 : tilt }}
              drag={bad === null}
              dragSnapToOrigin
              dragElastic={0.7}
              dragMomentum={false}
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              onDrag={(_, info) =>
                setToward(
                  sideOf(
                    info.point.x - window.scrollX,
                    info.point.y - window.scrollY,
                    info.offset.x
                  )
                )
              }
              onDragEnd={(_, info) => {
                const to = sideOf(
                  info.point.x - window.scrollX,
                  info.point.y - window.scrollY,
                  info.offset.x
                );
                setToward(null);
                if (to !== null) put(to);
              }}
              variants={{
                in: still ? { opacity: 1 } : { opacity: 0, y: -18, scale: 0.94 },
                here: { opacity: 1, y: 0, scale: 1 },
                out: (f: { x: number; y: number }) =>
                  still
                    ? { opacity: 0, transition: { duration: 0 } }
                    : {
                        x: f.x,
                        y: f.y,
                        scale: 0.42,
                        opacity: 0,
                        transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
                      },
              }}
              initial="in"
              animate="here"
              exit="out"
              transition={slide}
            >
              <LessonText text={now.text} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <motion.div className={s.bins} layout="position" transition={slide}>
        {step.bins.map((name, k) => (
          <motion.button
            key={k}
            ref={(el) => void (trays.current[k] = el)}
            type="button"
            className={s.bin}
            aria-label={binWords(step, cards, k as Side, n)}
            data-near={toward === k || undefined}
            data-bad={bad === k || undefined}
            disabled={done}
            onClick={() => put(k as Side)}
            animate={{ scale: toward === k && !still ? 1.02 : 1 }}
            transition={pop}
          >
            <b>
              <LessonText text={name} />
            </b>
            <ul>
              {cards.slice(0, n).map(
                (c, i) =>
                  c.bin === k && (
                    <motion.li
                      key={i}
                      initial={still ? false : { opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ ...slide, delay: still ? 0 : 0.12 }}
                    >
                      <LessonText text={c.text} />
                    </motion.li>
                  )
              )}
            </ul>
          </motion.button>
        ))}
      </motion.div>
    </div>
  );
}
