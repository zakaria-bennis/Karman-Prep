"use client";

// Guarantee (Cohort, Private 10, Private 20): the refund shown as real and earned. The research's
// second pain was conditions families learned about only when they claimed, so every requirement is
// here with its count, and what is missing is said early, in plain words.
//   1. Points: gained so far against the promise, from the starting score to the target.
//   2. The requirements, each met, on track, needing attention or missed.
//   3. What the family gets at each SAT result (offer.ts, GUARANTEE.outcomes).
import { motion } from "framer-motion";
import { GUARANTEE } from "@/lib/marketing/offer";
import type { PromiseState, ReqState } from "@/lib/parent/promise";
import { Empty, Link, Piece } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

export const STATE_WORD: Record<PromiseState, string> = {
  starting: "Starts soon",
  "on-track": "On track",
  attention: "Needs attention",
  lost: "Off track",
};

const REQ_WORD: Record<ReqState, string> = {
  met: "Done",
  ok: "On track",
  warn: "Needs attention",
  missed: "Missed",
  later: "Not yet",
};

function Mark({ state }: { state: ReqState }) {
  return (
    <svg className={styles.mark} data-state={state} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      {state === "met" || state === "ok" ? (
        <path d="M8 12.300l2.700 2.700L16.200 9.400" />
      ) : state === "warn" ? (
        <path d="M12 7.500v5.500M12 16.300v.2" />
      ) : state === "missed" ? (
        <path d="M9 9l6 6M15 9l-6 6" />
      ) : (
        <path d="M8.500 12h7" />
      )}
    </svg>
  );
}

export function Guarantee() {
  const child = useChild();
  const { ask, still } = useParent();
  const g = child.guarantee;
  const p = child.promise;
  if (!g || !p)
    return (
      <Piece title="Guarantee">
        <Empty>The score guarantee comes with the Cohort and Private plans.</Empty>
      </Piece>
    );
  const pkg =
    child.planId === "private-10" || child.planId === "private-20"
      ? GUARANTEE.private.packages[child.planId]
      : null;
  const outcomes = GUARANTEE.outcomes.map((o) => ({
    result: o.result,
    remedy: pkg
      ? o.remedy.replace("the next cohort free", `${pkg.freeSessions} free sessions`)
      : o.remedy,
  }));
  const share = g.needed ? Math.min(1, g.gained / g.needed) : 0;

  return (
    <div className={styles.grid}>
      <Piece
        className={styles.wide}
        label="Points"
        tint={
          p.state === "lost"
            ? "bad"
            : p.state === "attention"
              ? "warn"
              : p.state === "on-track"
                ? "good"
                : undefined
        }
      >
        <p className={styles.verdict}>{STATE_WORD[p.state]}</p>
        {g.needed && g.baseline !== null && g.target !== null ? (
          <div className={styles.road}>
            <div
              className={styles.roadTrack}
              role="img"
              aria-label={`${g.gained} of ${g.needed} points gained`}
            >
              <motion.i
                initial={still ? false : { scaleX: 0 }}
                animate={{ scaleX: share }}
                transition={
                  still
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 120, damping: 22, delay: 0.15 }
                }
              />
            </div>
            <div className={styles.roadEnds}>
              <span>
                <b>{g.baseline}</b>
                Start
              </span>
              <span className={styles.roadMid}>
                <b>+{g.gained}</b>
                of +{g.needed}
              </span>
              <span>
                <b>{g.target}</b>
                Target
              </span>
            </div>
          </div>
        ) : g.none ? (
          <p className={styles.small}>
            From a start of {GUARANTEE.noGuaranteeFrom}, the promise is a higher score, or{" "}
            {GUARANTEE.highStartProMonths} months of Pro free.
          </p>
        ) : (
          <p className={styles.small}>
            The target is set by the starting score: an SAT score report, or the placement exam.
          </p>
        )}
        {p.missing.length > 0 && (
          <ul className={styles.missing}>
            {p.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </Piece>

      <Piece title="Requirements">
        <ul className={styles.reqs}>
          {p.requirements.map((r) => (
            <li key={r.key} data-state={r.state}>
              <Mark state={r.state} />
              <span className={styles.reqName}>
                {r.name}
                <small>{REQ_WORD[r.state]}</small>
              </span>
              <b className={styles.reqValue}>{r.value}</b>
            </li>
          ))}
        </ul>
        <button type="button" className={styles.quiet} onClick={() => ask({ kind: "message" })}>
          Ask about the guarantee
        </button>
      </Piece>

      <Piece title="Outcomes">
        <ul className={styles.outcomes}>
          {outcomes.map((o) => (
            <li key={o.result}>
              <b>{o.result}</b>
              <span>{o.remedy}</span>
            </li>
          ))}
        </ul>
        <Link href="/refunds">Full terms</Link>
      </Piece>
    </div>
  );
}
