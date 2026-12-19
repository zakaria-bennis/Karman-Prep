"use client";

// Settings, Guarantee (a student paying for Pro): the Pro guarantee's live checklist and its claim.
// Where the student stands comes from the server (src/lib/pro-guarantee/store.ts), counted from
// their own Daily 10s, exams and subscription; nothing here is typed in by the student. The
// starting and the final score reports use the same upload as the Cohort's (ScoreReportUpload).
// Words: src/lib/pro-guarantee/words.ts. The design page (no student) shows a stand-in.
//   ?g=a|b|c          MOCKUP ROUND (2026-12-19): three layouts for the founder to pick from
//   ?gstate=...       the stand-in's state on the design page: none, working, ready, paid
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import ScoreReportUpload from "@/components/score-report/ScoreReportUpload";
import { actionSendProClaim } from "@/lib/pro-guarantee/actions";
import type { Item, Remedy, Standing } from "@/lib/pro-guarantee/rules";
import type { ProGuaranteeView } from "@/lib/pro-guarantee/store";
import { PRO_WORDS as W, sayDay } from "@/lib/pro-guarantee/words";
import { usePortalData } from "./portalData";
import { Group, Pick, Row, Say } from "./settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guarantee.module.css";

const item = (key: Item["key"], count: number, of: number): Item => ({
  key,
  count,
  of,
  done: count >= of,
});
const WORKING: Standing = {
  phase: "working",
  start: 1180,
  gain: 100,
  target: 1280,
  startDay: "2027-01-04",
  lastDay: "2027-04-03",
  daysLeft: 43,
  satBy: "2027-06-02",
  items: [item("pro", 47, 90), item("daily", 41, 60), item("exams", 5, 8)],
  claim: null,
};
const STAND_INS: Record<string, ProGuaranteeView> = {
  working: { covered: true, standing: WORKING, finalReport: null, finalWhy: null },
  none: {
    covered: true,
    standing: { ...WORKING, phase: "no-start", start: null, gain: null, target: null, items: [] },
    finalReport: null,
    finalWhy: null,
  },
  ready: {
    covered: true,
    standing: {
      ...WORKING,
      phase: "ready",
      daysLeft: 0,
      items: [item("pro", 90, 90), item("daily", 60, 60), item("exams", 8, 8)],
    },
    finalReport: { id: "stand-in", total: 1230, testDate: "2027-05-01" },
    finalWhy: null,
  },
};

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

const leftOf = (s: Standing) =>
  s.daysLeft === 0 ? W.ended : s.daysLeft === 1 ? W.dayLeft : fill(W.daysLeft, { n: s.daysLeft });

function Tick({ done }: { done: boolean }) {
  return (
    <svg
      className={styles.tick}
      data-done={done || undefined}
      viewBox="0 0 22 22"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="9.5" />
      {done && <path d="M6.8 11.4l2.8 2.8 5.6-6" />}
    </svg>
  );
}

function Bar({ i }: { i: Item }) {
  return (
    <span className={styles.bar} data-done={i.done || undefined} aria-hidden="true">
      <i style={{ width: `${Math.round((i.count / i.of) * 100)}%` }} />
    </span>
  );
}

/* A: a plain list, like the rest of Settings: one row per box, its count and a thin bar. */
function ListLayout({ s }: { s: Standing }) {
  return (
    <>
      <Group title={W.title}>
        <Row name={W.startLabel} value={String(s.start)} />
        <Row name={W.targetLabel} value={`${s.target} (+${s.gain})`} />
        {s.lastDay && <Row name={leftOf(s)} value={sayDay(s.lastDay)} />}
      </Group>
      <Group title="Checklist">
        {s.items.map((i) => (
          <Row
            key={i.key}
            name={W.items[i.key]}
            value={`${i.count} of ${i.of}`}
            below={<Bar i={i} />}
          >
            <Tick done={i.done} />
          </Row>
        ))}
      </Group>
    </>
  );
}

/* B: the 90 days as one road from the starting score to the target, the three counts under it. */
function RoadLayout({ s }: { s: Standing }) {
  const pro = s.items.find((i) => i.key === "pro");
  const at = pro ? Math.round((pro.count / pro.of) * 100) : 0;
  return (
    <Group>
      <div className={styles.road}>
        <div className={styles.ends}>
          <p>
            <small>{W.startLabel}</small>
            <b>{s.start}</b>
          </p>
          <p>
            <small>{W.targetLabel}</small>
            <b>{s.target}</b>
          </p>
        </div>
        <div className={styles.track} role="img" aria-label={`Day ${pro?.count} of ${pro?.of}`}>
          <i style={{ width: `${at}%` }} />
          <span style={{ left: `${at}%` }} />
        </div>
        <div className={styles.ends}>
          <small>{s.startDay && sayDay(s.startDay)}</small>
          <small>{leftOf(s)}</small>
          <small>{s.lastDay && sayDay(s.lastDay)}</small>
        </div>
      </div>
      <div className={styles.figures}>
        {s.items
          .filter((i) => i.key !== "pro")
          .map((i) => (
            <p key={i.key} data-done={i.done || undefined}>
              <b>
                {i.count}
                <span> / {i.of}</span>
              </b>
              <small>{W.items[i.key]}</small>
              <Bar i={i} />
            </p>
          ))}
      </div>
    </Group>
  );
}

/* C: what is left, said in one sentence, then the boxes as short ticked lines. */
function LeftLayout({ s, done }: { s: Standing; done?: string }) {
  const open = s.items.filter((i) => !i.done && i.key !== "pro");
  const left = open.map(
    (i) => `${i.of - i.count} more ${i.key === "daily" ? "Daily 10 days" : "full-length exams"}`
  );
  return (
    <Group>
      <div className={styles.left}>
        <p className={styles.say}>
          {left.length
            ? `${left.join(" and ")} by ${s.lastDay ? sayDay(s.lastDay).replace(/, \d{4}$/, "") : ""}.`
            : (done ?? W.phase.ready)}
        </p>
        <p className={styles.promise}>
          {s.start} to {s.target}, or your money back.
        </p>
      </div>
      <ul className={styles.ticks}>
        {s.items.map((i) => (
          <li key={i.key}>
            <Tick done={i.done} />
            <span>{W.items[i.key]}</span>
            <output>
              {i.count} of {i.of}
            </output>
          </li>
        ))}
      </ul>
    </Group>
  );
}

function Claim({ view, real }: { view: ProGuaranteeView; real: boolean }) {
  const router = useRouter();
  const s = view.standing;
  const [remedy, setRemedy] = useState<Remedy | null>(null);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, go] = useTransition();
  const claim = s.claim;
  if (claim || sent) {
    const text = !claim
      ? W.claim.submitted
      : claim.status === "submitted"
        ? W.claim.submitted
        : claim.status === "refused"
          ? fill(W.claim.refused, { reason: claim.reason ?? "" })
          : claim.remedy === "refund"
            ? W.claim.paidRefund
            : W.claim.paidMonths;
    return (
      <Group title={W.claim.title}>
        <Say tone={claim?.status === "refused" ? "problem" : "done"}>{text}</Say>
      </Group>
    );
  }
  if (s.phase !== "ready") return null;
  const report = view.finalReport;
  const owed = report !== null && view.finalWhy === null;
  return (
    <Group title="New score">
      <div className={styles.block}>
        {report?.total ? (
          <p className={styles.note}>
            <b>{fill(W.read, { total: report.total })}</b>
            {report.testDate ? ` ${fill(W.readDate, { date: sayDay(report.testDate) })}` : ""}
          </p>
        ) : (
          s.satBy && <p className={styles.note}>{fill(W.satBy, { date: sayDay(s.satBy) })}</p>
        )}
        {real && <ScoreReportUpload kind="after" onReceived={() => router.refresh()} />}
      </div>
      {report && view.finalWhy && <Say>{W.why[view.finalWhy]}</Say>}
      {owed && (
        <div className={styles.block}>
          <p className={styles.note}>{W.claim.owed}</p>
          <Pick<Remedy>
            label={W.claim.title}
            value={remedy}
            onChange={(v) => setRemedy(v)}
            options={[
              {
                value: "refund",
                label: W.claim.refund,
                extra: <small>{W.claim.refundNote}</small>,
              },
              {
                value: "pro-months",
                label: W.claim.months,
                extra: <small>{W.claim.monthsNote}</small>,
              },
            ]}
          />
          <button
            type="button"
            className={`${kit.go} ${styles.send}`}
            disabled={!remedy || busy}
            onClick={() =>
              go(async () => {
                setProblem("");
                if (!real) return setSent(true);
                const r = await actionSendProClaim({ reportId: report.id, remedy }).catch(
                  () => null
                );
                if (r?.ok) {
                  setSent(true);
                  router.refresh();
                } else setProblem(r && !r.ok ? r.error : W.claim.errors.save);
              })
            }
          >
            {busy ? W.claim.sending : W.claim.send}
          </button>
          {problem && <Say tone="problem">{problem}</Say>}
        </div>
      )}
    </Group>
  );
}

export function Guarantee() {
  const data = usePortalData();
  const params = useSearchParams();
  const router = useRouter();
  const real = data !== null;
  const view = real
    ? (data.proGuarantee ?? null)
    : (STAND_INS[params.get("gstate") ?? "working"] ?? STAND_INS.working!);
  if (!view) return null;
  const s = view.standing;
  const variant = params.get("g") ?? "c";
  if (s.phase === "no-start" || s.phase === "review")
    return (
      <Group title={W.title}>
        <div className={styles.block}>
          <p className={styles.note}>{W.phase[s.phase]}</p>
          {s.phase === "no-start" &&
            (real ? (
              <ScoreReportUpload kind="before" onReceived={() => router.refresh()} />
            ) : (
              <button type="button" className={`${kit.go} ${styles.send}`}>
                {W.noStartButton}
              </button>
            ))}
        </div>
      </Group>
    );
  const Layout: (p: { s: Standing; done?: string }) => ReactNode =
    variant === "b" ? RoadLayout : variant === "c" ? LeftLayout : ListLayout;
  // once the final report is in, the headline says how it came out
  const done =
    s.phase === "ready" && view.finalReport
      ? view.finalWhy === null
        ? W.missedTarget
        : view.finalWhy === "kept"
          ? W.why.kept
          : undefined
      : undefined;
  const ended = s.phase === "lapsed" || s.phase === "missed" || s.phase === "closed";
  return (
    <>
      {s.phase === "no-target" ? (
        <Group title={W.title}>
          <Row name={W.startLabel} value={String(s.start)} />
          <Say>{W.phase["no-target"]}</Say>
        </Group>
      ) : (
        <Layout s={s} done={done} />
      )}
      {ended && <Say tone="problem">{W.phase[s.phase]}</Say>}
      <Claim view={view} real={real} />
    </>
  );
}
