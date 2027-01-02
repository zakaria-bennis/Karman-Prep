"use client";

// Guarantee (Cohort, Private 10, Private 20): the refund shown as real and earned, warned early (the
// research's second pain: conditions families learned about only when they claimed). On the student
// portal's plain glass; color is carried by the marks and the state's word, never by the card.
//   1. State: on track or not, the predicted score on the road from the guarantee's official start to
//      its target (none until that start is in: then one step), and what needs the parent. The frame
//      keeps its size in every state, so nothing jumps when the start comes in.
//   2. Requirements: each with its count and one pill.
//   3. Outcomes: what the family gets at each SAT result (offer.ts, GUARANTEE.outcomes), folded shut
//      until asked for.
import { SUPPORT } from "@/lib/tutor-parent/model";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { monthsInWords } from "@/lib/marketing/number-words";
import { GUARANTEE } from "@/lib/marketing/offer";
import type {
  PromisePlan,
  PromiseState,
  PromiseStatus,
  ReqState,
  Requirement,
} from "@/lib/parent/promise";
import { Empty, More, Piece } from "./bits";
import { useChild, useParent } from "./context";
import { Pill, Stat, glass, kit } from "@/components/portal-kit/kit";
import { ScoreRoad, StateMark, type Tone } from "./figures";
import {
  START_STEP,
  START_UNREAD,
  startMissingLine,
  startReviewLineFor,
} from "@/lib/guarantee/start-words";
import { CLAIM_WORDS, NO_GUARANTEE_LATE, todoFor } from "@/lib/guarantee/claim-words";
import { scoreOf, type ChildView } from "@/lib/parent/view";
import { roadOf } from "@/lib/parent/guarantee";
import type { Standing } from "@/lib/pro-guarantee/rules";
import {
  PRO_ENDS,
  PRO_REMEDY,
  PRO_STEPS,
  PRO_TARGETS,
  PRO_WORDS,
  sayDay,
} from "@/lib/pro-guarantee/words";
import styles from "./styles";

/** None for "open": the page keeps to the counts. */
export const STATE_WORD: Record<Exclude<PromiseState, "open">, string> = {
  starting: "Starts soon",
  "on-track": "On track",
  attention: "Needs attention",
  lost: "Ended",
  done: "Done",
};

export const STATE_TONE: Record<Exclude<PromiseState, "open">, Tone> = {
  starting: "calm",
  "on-track": "good",
  attention: "warn",
  lost: "bad",
  done: "good",
};

const REQ: Record<Exclude<ReqState, "count">, { word: string; tone: Tone }> = {
  met: { word: "Done", tone: "good" },
  ok: { word: "On track", tone: "good" },
  warn: { word: "Needs attention", tone: "warn" },
  missed: { word: "Missed", tone: "bad" },
  later: { word: "Not yet", tone: "calm" },
};

/** What needs the parent, most urgent first, each in its requirement's color: what happened, and what to do. */
export function alertsOf(
  p: PromiseStatus,
  { plan, name }: { plan: PromisePlan; name: string },
  skip: Requirement["key"] | null = null
): { say: string; tone: Tone }[] {
  return (["missed", "warn"] as const).flatMap((state) =>
    p.requirements
      .filter((r) => r.state === state && r.say && r.key !== skip)
      .map((r) => ({
        say: [r.say, todoFor(r, plan, name)].filter(Boolean).join(" "),
        tone: REQ[state].tone,
      }))
  );
}

const DOWN = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M6.500 9.500l5.500 5.500 5.500-5.500" />
  </svg>
);

/** What a claim's state reads as, for the parent. */
const CLAIM_WORD = {
  submitted: "In review",
  paid: "Paid",
  approved: "Approved",
  refused: "Refused",
} as const;

const claimTone = (status: keyof typeof CLAIM_WORD): Tone =>
  status === "refused" ? "bad" : status === "submitted" ? "calm" : "good";

/** Where the Pro guarantee stands, in a word. */
function proState(s: Standing): { word: string; tone: Tone } {
  if (s.claim)
    return {
      word: CLAIM_WORD[s.claim.status],
      tone: claimTone(s.claim.status),
    };
  switch (s.phase) {
    case "ready":
      return { word: "Ready", tone: "good" };
    case "working":
      return { word: "Working", tone: "calm" };
    case "no-start":
      return { word: "Not started", tone: "calm" };
    case "review":
      return { word: "In review", tone: "calm" };
    case "no-target":
      return { word: "No target", tone: "calm" };
    case "lapsed":
    case "missed":
    case "closed":
      return { word: "Ended", tone: "bad" };
    default:
      return { word: "Ended", tone: "calm" };
  }
}

/** The guarantee in a word, for the line on a phone's Progress: the state this page opens with. Null without one. */
export function guaranteeState(
  child: Pick<ChildView, "guarantee" | "promise" | "claim" | "pro" | "failed">
): { word: string; tone: Tone } | null {
  if (child.guarantee && child.promise && child.claim)
    return { word: CLAIM_WORD[child.claim.status], tone: claimTone(child.claim.status) };
  if (child.guarantee && child.promise) {
    const { state } = child.promise;
    return state === "open" ? null : { word: STATE_WORD[state], tone: STATE_TONE[state] };
  }
  return child.pro && !child.failed.includes("guarantee") ? proState(child.pro) : null;
}

/* The Pro guarantee, read only: the same standing the student sees in Settings, counted on the
   server from the student's own Daily 10s, exams and subscription. The student sends the reports
   and the claim from their own portal. */
function ProGuarantee({ s }: { s: Standing }) {
  const W = PRO_WORDS;
  const live = s.phase === "working" || s.phase === "ready" || s.phase === "claimed";
  const { word, tone } = proState(s);
  const say =
    s.phase === "claimed"
      ? s.claim?.status === "refused"
        ? s.claim.reason
        : null
      : W.parentPhase[s.phase];
  return (
    <div className={styles.grid}>
      <Piece
        label="Status"
        title={
          <span className={styles.titled}>
            Status
            <Pill tone={tone}>{word}</Pill>
          </span>
        }
        className={styles.module}
      >
        <div className={styles.startFrame}>
          {s.start !== null && s.target !== null ? (
            <>
              <Stat hero value={s.target} label={W.targetLabel} />
              <p className={styles.foot}>
                {`${W.startLabel} ${s.start}`}
                {live && s.lastDay ? `, ${W.ended.toLowerCase()} ${sayDay(s.lastDay)}` : ""}
              </p>
            </>
          ) : s.start !== null ? (
            <Stat hero value={s.start} label={W.startLabel} />
          ) : null}
          {say && <p className={styles.foot}>{say}</p>}
        </div>
      </Piece>
      {s.start !== null && s.target !== null && (
        <Piece title="Checklist" className={styles.module}>
          <ul className={styles.reqs}>
            {s.items.map((i) => (
              <li key={i.key}>
                <span className={styles.reqName}>
                  {W.items[i.key]}
                  <small>{`${i.count} of ${i.of}`}</small>
                </span>
                <Pill tone={i.done ? "good" : "calm"}>{i.done ? "Done" : "Not yet"}</Pill>
              </li>
            ))}
          </ul>
        </Piece>
      )}
      <details className={`${glass} ${styles.fold} ${styles.wide}`}>
        <summary>
          How it works
          {DOWN}
        </summary>
        <ul className={styles.outcomes}>
          <li>
            <b>Target</b>
            <span>
              {PRO_TARGETS}. {PRO_WORDS.parentPhase["no-target"]}
            </span>
          </li>
          {PRO_STEPS.map((step) => (
            <li key={step.title}>
              <b>{step.title}</b>
              <span>{step.text}</span>
            </li>
          ))}
          <li>
            <b>If the target is missed</b>
            <span>{PRO_REMEDY}</span>
          </li>
          <li>
            <b>When it ends</b>
            <span>{PRO_ENDS}</span>
          </li>
        </ul>
        <More href="/terms#pro-guarantee">Terms</More>
      </details>
    </div>
  );
}

export function Guarantee() {
  const child = useChild();
  const { ask } = useParent();
  const g = child.guarantee;
  const p = child.promise;
  if (child.late)
    return (
      <Piece title="Guarantee">
        <p className={styles.startLead}>{NO_GUARANTEE_LATE.after}</p>
        <More href="/terms#guarantee">Terms</More>
      </Piece>
    );
  if ((!g || !p) && child.failed.includes("guarantee"))
    return (
      <Piece title="Guarantee">
        <DidntLoad inline />
      </Piece>
    );
  if ((!g || !p) && child.pro) return <ProGuarantee s={child.pro} />;
  if (!g || !p)
    return (
      <Piece title="Guarantee">
        <Empty>Comes with the Cohort and Private plans</Empty>
      </Piece>
    );
  const pkg =
    child.promisePlan === "private-10" || child.promisePlan === "private-20"
      ? GUARANTEE.private.packages[child.promisePlan]
      : null;
  const outcomes = GUARANTEE.outcomes.map((o) => ({
    result: o.result,
    remedy: pkg
      ? o.remedy.replace("the next cohort free", `${pkg.freeSessions} free sessions`)
      : o.remedy,
  }));
  const state = guaranteeState(child);
  // how the student is doing now: the predicted score, never called the guarantee's gain
  const predicted = scoreOf(child.student).now;
  const road = roadOf(g);
  // no start yet: the sentence above already says so, so the list leaves out the start's own line
  const alerts = alertsOf(
    p,
    { plan: child.promisePlan ?? "cohort", name: child.firstName },
    child.start === "none" ? "baseline" : null
  );
  const ended = !child.claim && p.state === "lost";

  return (
    <div className={styles.grid}>
      <Piece
        label="Status"
        title={
          <span className={styles.titled}>
            Status
            {state && <Pill tone={state.tone}>{state.word}</Pill>}
          </span>
        }
        className={styles.module}
      >
        <div
          className={styles.startFrame}
          data-state={g.baseline === null && child.start !== "unknown" ? "prompt" : undefined}
        >
          {child.start === "unknown" ? (
            // a read failed: the frame keeps its size and claims nothing (an existing portal sentence)
            <p className={styles.foot}>{START_UNREAD}</p>
          ) : g.baseline !== null ? (
            <>
              <Stat
                hero
                value={predicted ?? g.baseline}
                label={predicted !== null ? "Predicted" : "Start score"}
              />
              {road ? (
                <ScoreRoad start={road.start} now={predicted ?? road.start} target={road.target} />
              ) : (
                <p className={styles.foot}>
                  {`From ${GUARANTEE.noGuaranteeFrom}: a higher score, or ${monthsInWords(GUARANTEE.highStartProMonths)} of Pro free`}
                </p>
              )}
            </>
          ) : child.start === "review" ? (
            // in review: no big word, the founder's sentence (2026-12-08), nothing to press
            <p className={styles.startLead}>
              {startReviewLineFor(child.startWhy, child.firstName)}
            </p>
          ) : (
            // no start yet: what starts it, and the one thing a parent can do from here
            <>
              <div className={styles.startPrompt}>
                <p className={styles.startLead}>{startMissingLine(child.firstName)}</p>
                <p className={styles.foot}>{START_STEP}</p>
              </div>
              <button type="button" className={kit.go} onClick={() => ask({ kind: "message" })}>
                Write to {child.writesTo ?? SUPPORT}
              </button>
            </>
          )}
        </div>
        {child.claim ? (
          // the claim is what counts now: its answer, and no alerts beside it
          <p className={styles.foot}>{child.claim.say}</p>
        ) : (
          alerts.length > 0 && (
            <ul className={styles.alerts}>
              {alerts.map((a) => (
                <li key={a.say}>
                  <StateMark tone={a.tone} size={18} />
                  {a.say}
                </li>
              ))}
            </ul>
          )
        )}
        {ended && <p className={styles.foot}>{CLAIM_WORDS.lost}</p>}
      </Piece>

      <Piece
        title="Requirements"
        className={styles.module}
        action={
          <button type="button" className={styles.more} onClick={() => ask({ kind: "message" })}>
            Ask
          </button>
        }
      >
        <ul className={styles.reqs}>
          {p.requirements.map((r) => (
            <li key={r.key}>
              <span className={styles.reqName}>
                {r.name}
                <small>{r.value}</small>
              </span>
              {r.state !== "count" && <Pill tone={REQ[r.state].tone}>{REQ[r.state].word}</Pill>}
            </li>
          ))}
        </ul>
      </Piece>

      {/* what a result pays is not offered once the guarantee has ended */}
      {!ended && (
        <details className={`${glass} ${styles.fold} ${styles.wide}`}>
          <summary>
            Outcomes
            {DOWN}
          </summary>
          <ul className={styles.outcomes}>
            {outcomes.map((o) => (
              <li key={o.result}>
                <b>{o.result}</b>
                <span>{o.remedy}</span>
              </li>
            ))}
          </ul>
          <More href="/refunds">Terms</More>
        </details>
      )}
    </div>
  );
}
