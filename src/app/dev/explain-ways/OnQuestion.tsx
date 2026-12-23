"use client";
// What happens on the question itself: the passage that can be tapped, the figure that moves, and the
// reasons inside the answer choices.
import { AnimatePresence, motion } from "framer-motion";
import MathText from "@/components/learn/MathText";
import { useShellMotion } from "@/components/learn/quiz-shell/motion";
import { CHECKS, COVERS, PIECES } from "./content";
import { CheckIcon } from "./icons";
import styles from "./ways.module.css";
import type { Corner, Way } from "./use-way";

const EASE = [0.16, 1, 0.3, 1] as const;

export function Passage({ way, className }: { way: Way; className: string }) {
  const live = way.step === 1;
  return (
    <>
      <p className={className}>
        The following text is from Lena Adwick&apos;s 2011 novel The Morning Ferry.
      </p>
      <p className={`${className} ${styles.text}`} data-live={live || undefined}>
        {PIECES.map((p, i) => {
          if (p.still) return <span key={i}>{p.text}</span>;
          const lit = !!p.check && (way.solved || way.found.includes(p.check));
          const state = lit ? "right" : live && way.help && p.check ? "hint" : undefined;
          return live ? (
            <span
              key={i}
              role="button"
              tabIndex={0}
              className={styles.piece}
              data-state={state}
              onClick={() => way.tapPiece(i)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                e.stopPropagation();
                way.tapPiece(i);
              }}
            >
              {p.text}
            </span>
          ) : (
            <span key={i} className={lit ? styles.piece : undefined} data-state={state}>
              {p.text}
            </span>
          );
        })}
      </p>
    </>
  );
}

/** Inside a choice: which of the three checks it explains, or why it fails. */
export function InChoice({ way, letter }: { way: Way; letter: string }) {
  const { reduced } = useShellMotion();
  const tested = way.tested.includes(letter);
  const open = way.opened.includes(letter);
  return (
    <AnimatePresence initial={false}>
      {(open || tested) && (
        <motion.span
          key="note"
          className={styles.note}
          initial={reduced ? false : { height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE }}
        >
          {tested && (
            <span className={styles.checks}>
              {CHECKS.map((c, i) => (
                <motion.span
                  key={c}
                  data-yes={COVERS[letter].includes(c) || undefined}
                  initial={reduced ? false : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25, delay: 0.1 + i * 0.14, ease: EASE }}
                >
                  <CheckIcon of={c} size={20} />
                  {c}
                </motion.span>
              ))}
            </span>
          )}
          {open && !tested && (
            <span className={styles.why}>
              <MathText text={way.lesson.inChoice[letter]} />
            </span>
          )}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

// The board, 15 to an inch: the height is 9, so half the base is 5.2; the student's own slip makes it 15.6.
const W = 460;
const H = 200;
const X = 205;
const TOP = 22;
const BASE = 157;
const HALF = 77.9;
const SLIP = 233.8;

function Tag({ x, y, on, children }: { x: number; y: number; on?: string; children: string }) {
  return (
    <motion.span
      className={styles.tag}
      data-on={on}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      <MathText text={children} />
    </motion.span>
  );
}

/** The two ways to go from 9 to the short side, as a lesson's tiles. */
function Tiles({ way }: { way: Way }) {
  return (
    <motion.div
      className={styles.tiles}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      <button
        type="button"
        data-tile="times"
        data-bad={way.move === "times" || undefined}
        onClick={() => way.tapMove("times")}
      >
        <MathText text={"\\(9 \\cdot \\sqrt{3}\\)"} />
      </button>
      <button type="button" data-tile="over" onClick={() => way.tapMove("over")}>
        <MathText text={"\\(9 \\div \\sqrt{3}\\)"} />
      </button>
    </motion.div>
  );
}

export function Board({ way }: { way: Way }) {
  const { reduced } = useShellMotion();
  const { step, corner, move } = way;
  const done = way.solved;
  const slip = move === "times" && !done;
  const right = X + (slip ? SLIP : HALF);
  const glide = { duration: reduced ? 0 : 0.9, ease: EASE };
  const draw = (delay: number) => ({
    initial: reduced ? undefined : { pathLength: 0 },
    animate: { pathLength: 1 },
    transition: { duration: 0.6, delay, ease: EASE },
  });
  const corners: [Corner, number, number, string][] = [
    ["top", X + 16, TOP + 62, "30^\\circ"],
    ["foot", X + 22, BASE - 22, "90^\\circ"],
    ["side", right - (slip ? 48 : 25), BASE - (slip ? 11 : 16), slip ? "30^\\circ" : "60^\\circ"],
  ];
  return (
    <motion.div
      className={styles.board}
      initial={reduced ? false : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      <div
        className={styles.plane}
        data-slip={slip || undefined}
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {/* the half in use is tinted */}
          <motion.path
            className={slip ? styles.badHalf : styles.half}
            initial={false}
            animate={{ d: `M${X} ${TOP}L${right} ${BASE}L${X} ${BASE}Z` }}
            transition={glide}
          />
          <motion.path
            className={styles.ink}
            d={`M${X} ${TOP}L${X - HALF} ${BASE}L${X} ${BASE}`}
            {...draw(0.1)}
          />
          <motion.path
            className={slip ? styles.bad : styles.ink}
            initial={false}
            animate={{ d: `M${X} ${TOP}L${right} ${BASE}L${X} ${BASE}` }}
            transition={glide}
          />
          <motion.path
            className={`${styles.ink} ${corner === "side" ? styles.good : ""}`}
            d={`M${X} ${TOP}V${BASE}`}
            {...draw(0.6)}
          />
          <path className={styles.thin} d={`M${X} ${BASE - 9}h9v9`} />
          {/* across from 60: the way from the corner to the 9 */}
          {corner === "side" && !done && !slip && (
            <motion.path
              className={styles.across}
              d={`M${right - 20} ${BASE - 26}Q${X + 34} ${BASE - 52} ${X + 6} ${(TOP + BASE) / 2 + 8}`}
              {...draw(0)}
            />
          )}
          {done &&
            [
              `M${X - HALF} ${BASE}H${X + HALF}`,
              `M${X + HALF} ${BASE}L${X} ${TOP}`,
              `M${X} ${TOP}L${X - HALF} ${BASE}`,
            ].map((d, i) => (
              <motion.path key={d} className={styles.edge} d={d} {...draw(0.35 + i * 0.55)} />
            ))}
        </svg>
        <Tag x={X - 13} y={(TOP + BASE) / 2 + 12} on={corner === "side" ? "good" : undefined}>
          {"\\(9\\)"}
        </Tag>
        {corners
          .filter(([c]) => !done || c !== "foot")
          .map(([c, x, y, name]) => (
            <motion.button
              key={c}
              type="button"
              className={styles.corner}
              data-picked={corner === c || undefined}
              data-good={(corner === c && c === "side" && !slip) || undefined}
              data-hint={(step === 1 && way.help && c === "side") || undefined}
              disabled={step !== 1}
              aria-label={`The ${c === "top" ? "30" : c === "foot" ? "90" : "60"} degree angle`}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1, left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
              transition={{ ...glide, opacity: { duration: 0.3, delay: 0.9 } }}
              onClick={() => way.tapCorner(c)}
            >
              <MathText text={`\\(${name}\\)`} />
            </motion.button>
          ))}
        {slip && (
          <Tag x={X + SLIP / 2} y={BASE + 19} on="bad">
            {"\\(9\\sqrt{3} \\approx 15.6\\)"}
          </Tag>
        )}
        {done && (
          <Tag x={X + HALF / 2} y={BASE + 19} on="good">
            {"\\(3\\sqrt{3}\\)"}
          </Tag>
        )}
        {done && (
          <Tag x={X + 62} y={(TOP + BASE) / 2 - 8} on="good">
            {"\\(6\\sqrt{3}\\)"}
          </Tag>
        )}
        {done && (
          <Tag x={X - 62} y={(TOP + BASE) / 2 - 8} on="good">
            {"\\(6\\sqrt{3}\\)"}
          </Tag>
        )}
      </div>
      {step === 2 && <Tiles way={way} />}
    </motion.div>
  );
}
