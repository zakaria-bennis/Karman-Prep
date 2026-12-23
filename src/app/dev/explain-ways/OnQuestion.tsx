"use client";
// What the part of the explanation in hand does to the question itself: words light or gray out, the
// blank fills, two sentences are joined, and the figure is built.
import { motion } from "framer-motion";
import MathText from "@/components/learn/MathText";
import { useShellMotion } from "@/components/learn/quiz-shell/motion";
import type { Piece } from "./content";
import { Words } from "./Meaning";
import styles from "./ways.module.css";
import type { Way } from "./use-way";

const EASE = [0.16, 1, 0.3, 1] as const;

function Pieces({ way, pieces }: { way: Way; pieces: Piece[] }) {
  const { now, bad } = way;
  return pieces.map((p, i) => {
    if ("blank" in p)
      return now.fill ? (
        <motion.span
          key={now.fill}
          className={styles.fill}
          data-label={now.labels?.blank}
          data-tone={now.own ? "own" : bad ? "bad" : "good"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: EASE }}
        >
          {now.fill}
        </motion.span>
      ) : (
        <span key="blank">______</span>
      );
    const good = !!p.id && now.good?.includes(p.id);
    const lit = good || (!!p.id && now.lit?.includes(p.id));
    const gray = !!p.id && now.gray?.includes(p.id);
    return (
      <span
        key={i}
        className={p.id ? styles.piece : undefined}
        data-state={gray ? "gray" : lit ? (bad && !good ? "bad" : "good") : undefined}
        data-label={p.id && now.labels?.[p.id]}
      >
        <Words>{p.t}</Words>
      </span>
    );
  });
}

/** The arrow from one sentence to the next: straight on, or turned back when it goes against it. */
function Link({ way }: { way: Way }) {
  const { reduced } = useShellMotion();
  const link = way.now.link;
  const turn = !!link?.turn;
  const glide = { duration: reduced ? 0 : 0.6, ease: EASE };
  return (
    <span className={styles.link} data-on={!!link || undefined} aria-live="polite">
      <svg viewBox="0 0 48 44" aria-hidden="true">
        <motion.path
          initial={false}
          animate={{ d: turn ? "M10 4C10 46 38 46 38 12" : "M24 4C24 14 24 26 24 38" }}
          transition={glide}
        />
        <motion.path
          initial={false}
          animate={{ d: turn ? "M31 19L38 12L45 19" : "M17 31L24 38L31 31" }}
          transition={glide}
        />
      </svg>
      {link && (
        <motion.b
          key={link.says}
          initial={{ opacity: 0, y: reduced ? 0 : 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: reduced ? 0 : 0.15, ease: EASE }}
        >
          {link.says}
        </motion.b>
      )}
    </span>
  );
}

export function Passage({ way, className }: { way: Way; className: string }) {
  const { passage = [], linked, stops } = way.lesson;
  // room for the labels is kept from the start, so no line moves when one appears
  const labeled = stops.some((s) => s.labels);
  return passage.map((pieces, i) => (
    <div key={i}>
      {linked && i === passage.length - 1 && <Link way={way} />}
      <p className={className} data-labeled={labeled || undefined}>
        <Pieces way={way} pieces={pieces} />
      </p>
    </div>
  ));
}

// The board, 15 to an inch: the height is 9, so half the base is 5.2; the student's own slip makes it 15.6.
const W = 460;
const H = 200;
const X = 205;
const TOP = 22;
const BASE = 157;
const HALF = 77.9;
const SLIP = 233.8;

function Tag({ x, y, tone, children }: { x: number; y: number; tone?: string; children: string }) {
  return (
    <motion.span
      className={styles.tag}
      data-on={tone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      <MathText text={`\\(${children}\\)`} />
    </motion.span>
  );
}

/** The triangle, built a part at each stop: 0 their slip, 1 two halves, 2 the short side, 3 a full
 *  side, 4 all the way around. */
export function Board({ way }: { way: Way }) {
  const { reduced } = useShellMotion();
  const at = way.now.figure ?? 1;
  const slip = at === 0;
  const right = X + (slip ? SLIP : HALF);
  const glide = { duration: reduced ? 0 : 0.9, ease: EASE };
  const draw = (delay: number) => ({
    initial: reduced ? false : { pathLength: 0 },
    animate: { pathLength: 1 },
    transition: { duration: reduced ? 0 : 0.6, delay: reduced ? 0 : delay, ease: EASE },
  });
  const around = [
    `M${X - HALF} ${BASE}H${X + HALF}`,
    `M${X + HALF} ${BASE}L${X} ${TOP}`,
    `M${X} ${TOP}L${X - HALF} ${BASE}`,
  ];
  return (
    <div className={styles.board}>
      <div
        className={styles.plane}
        data-slip={slip || undefined}
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <motion.path
            className={slip ? styles.badHalf : styles.half}
            initial={false}
            animate={{
              d: `M${X} ${TOP}L${right} ${BASE}L${X} ${BASE}Z`,
              opacity: at === 4 ? 0 : 1,
            }}
            transition={glide}
          />
          <path className={styles.ink} d={`M${X} ${TOP}L${X - HALF} ${BASE}L${X} ${BASE}`} />
          <motion.path
            className={slip ? styles.bad : styles.ink}
            initial={false}
            animate={{ d: `M${X} ${TOP}L${right} ${BASE}L${X} ${BASE}` }}
            transition={glide}
          />
          <path className={styles.ink} d={`M${X} ${TOP}V${BASE}`} />
          <path className={styles.thin} d={`M${X} ${BASE - 9}h9v9`} />
          {at === 2 && (
            <>
              <motion.path className={styles.edge} d={`M${X} ${TOP}V${BASE}`} {...draw(0)} />
              <motion.path className={styles.edge} d={`M${X} ${BASE}H${X + HALF}`} {...draw(0.5)} />
            </>
          )}
          {at === 3 && <motion.path className={styles.edge} d={around[0]} {...draw(0)} />}
          {at === 4 &&
            around.map((d, i) => (
              <motion.path key={d} className={styles.edge} d={d} {...draw(i * 0.5)} />
            ))}
        </svg>
        <Tag x={X - 13} y={(TOP + BASE) / 2 + 12} tone={at === 2 ? "good" : undefined}>
          9
        </Tag>
        <Tag x={X + 16} y={TOP + 62}>
          {"30^\\circ"}
        </Tag>
        {!slip && (
          <Tag x={right - 25} y={BASE - 16} tone={at === 2 ? "good" : undefined}>
            {"60^\\circ"}
          </Tag>
        )}
        {slip && (
          <Tag x={X + SLIP / 2} y={BASE + 19} tone="bad">
            {"9\\sqrt{3} \\approx 15.6"}
          </Tag>
        )}
        {at === 2 && (
          <Tag x={X + HALF / 2} y={BASE + 19} tone="good">
            {"3\\sqrt{3}"}
          </Tag>
        )}
        {at >= 3 && (
          <Tag x={X} y={BASE + 19} tone="good">
            {"6\\sqrt{3}"}
          </Tag>
        )}
        {at === 4 && (
          <>
            <Tag x={X + 62} y={(TOP + BASE) / 2 - 8} tone="good">
              {"6\\sqrt{3}"}
            </Tag>
            <Tag x={X - 62} y={(TOP + BASE) / 2 - 8} tone="good">
              {"6\\sqrt{3}"}
            </Tag>
          </>
        )}
      </div>
    </div>
  );
}
