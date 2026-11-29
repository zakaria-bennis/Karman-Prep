"use client";

// Guarantee (Cohort, Private 10, Private 20): the refund shown as real and earned, warned early (the
// research's second pain: conditions families learned about only when they claimed). On the student
// portal's plain glass; color is carried by the marks and the state's word, never by the card.
//   1. State: on track or not, points gained of the promise, the road from start to target, and the
//      one or two things that need the parent.
//   2. Requirements: each with its count and one colored mark.
//   3. Outcomes: what the family gets at each SAT result (offer.ts, GUARANTEE.outcomes).
import { GUARANTEE } from "@/lib/marketing/offer";
import type { PromiseState, PromiseStatus, ReqState } from "@/lib/parent/promise";
import { Empty, Link, Piece } from "./bits";
import { useChild, useParent } from "./context";
import { ScoreRoad, StateMark, type Tone } from "./figures";
import styles from "./styles";

export const STATE_WORD: Record<PromiseState, string> = {
  starting: "Starts soon",
  "on-track": "On track",
  attention: "Needs attention",
  lost: "Off track",
};

const STATE_TONE: Record<PromiseState, Tone> = {
  starting: "calm",
  "on-track": "good",
  attention: "warn",
  lost: "bad",
};

const REQ: Record<ReqState, { word: string; tone: Tone }> = {
  met: { word: "Done", tone: "good" },
  ok: { word: "On track", tone: "good" },
  warn: { word: "Needs attention", tone: "warn" },
  missed: { word: "Missed", tone: "bad" },
  later: { word: "Not yet", tone: "calm" },
};

/** What needs the parent, most urgent first, each in its requirement's color. */
export function alertsOf(p: PromiseStatus): { say: string; tone: Tone }[] {
  return (["missed", "warn"] as const).flatMap((state) =>
    p.requirements
      .filter((r) => r.state === state && r.say)
      .map((r) => ({ say: r.say, tone: REQ[state].tone }))
  );
}

export function Guarantee() {
  const child = useChild();
  const { ask } = useParent();
  const g = child.guarantee;
  const p = child.promise;
  if (!g || !p)
    return (
      <Piece title="Guarantee">
        <Empty>Comes with the Cohort and Private plans</Empty>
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
  const tone = STATE_TONE[p.state];

  return (
    <div className={styles.grid}>
      <Piece title="Status" className={styles.module}>
        <p className={styles.status} data-tone={tone}>
          <StateMark tone={tone} size={22} />
          {STATE_WORD[p.state]}
        </p>
        {g.needed && g.baseline !== null && g.target !== null ? (
          <>
            <p className={styles.figure}>
              +{g.gained}
              <small>of +{g.needed} points</small>
            </p>
            <ScoreRoad start={g.baseline} now={g.baseline + g.gained} target={g.target} />
          </>
        ) : g.none ? (
          <p className={styles.foot}>
            From {GUARANTEE.noGuaranteeFrom}: a higher score, or {GUARANTEE.highStartProMonths}{" "}
            months of Pro free
          </p>
        ) : (
          <p className={styles.foot}>The target comes from the starting score</p>
        )}
        {p.missing.length > 0 && (
          <ul className={styles.alerts}>
            {alertsOf(p).map((a) => (
              <li key={a.say} data-tone={a.tone}>
                <StateMark tone={a.tone} size={18} />
                {a.say}
              </li>
            ))}
          </ul>
        )}
      </Piece>

      <Piece title="Requirements" className={styles.module}>
        <ul className={styles.reqs}>
          {p.requirements.map((r) => (
            <li key={r.key}>
              <StateMark tone={REQ[r.state].tone} size={26} />
              <span className={styles.reqName}>
                {r.name}
                <small data-tone={REQ[r.state].tone}>{REQ[r.state].word}</small>
              </span>
              <b className={styles.reqValue}>{r.value}</b>
            </li>
          ))}
        </ul>
        <button type="button" className={styles.quiet} onClick={() => ask({ kind: "message" })}>
          Ask a question
        </button>
      </Piece>

      <Piece title="Outcomes" className={styles.wide} action={<Link href="/refunds">Terms</Link>}>
        <ul className={styles.outcomes}>
          {outcomes.map((o) => (
            <li key={o.result}>
              <b>{o.result}</b>
              <span>{o.remedy}</span>
            </li>
          ))}
        </ul>
      </Piece>
    </div>
  );
}
