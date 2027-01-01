"use client";

// Settings, Guarantee (a student paying for Pro): the Pro guarantee's live checklist and its claim.
// Where the student stands comes from the server (src/lib/pro-guarantee/store.ts), counted from
// their own Daily 10s, exams and subscription; nothing here is typed in by the student. The
// starting and the final score reports use the same upload as the Cohort's (ScoreReportUpload).
// Words: src/lib/pro-guarantee/words.ts. The design page (no student) shows a stand-in.
// A student on Free, or on Pro from their school, is shown the advertisement (GuaranteeAds.tsx).
//   ?gstate=...       the stand-in's state on the design page: none, working, ready, paid, sell
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import ScoreReportUpload from "@/components/score-report/ScoreReportUpload";
import { PRO_GUARANTEE as P } from "@/lib/marketing/offer";
import { actionSendProClaim } from "@/lib/pro-guarantee/actions";
import type { Item, Standing } from "@/lib/pro-guarantee/rules";
import type { ProGuaranteeView } from "@/lib/pro-guarantee/store";
import { PRO_EARLIER_CLAIM as EARLIER, PRO_WORDS as W, sayDay } from "@/lib/pro-guarantee/words";
import DidntLoad from "./DidntLoad";
import { GuaranteeAd } from "./GuaranteeAds";
import { adStart } from "./guaranteeAdScore";
import { GuaranteeRings } from "./GuaranteeLooks";
import { usePortalData } from "./portalData";
import { sellsGuarantee } from "./settingsFolders";
import { designSatDates } from "./settingsStore";
import { Group, Row, Say } from "./settingsControls";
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
  satBy: null,
  proEndedDay: null,
  items: [
    item("pro", 47, P.windowDays),
    item("daily", 41, P.dailyTenDays),
    item("exams", 5, P.fullExams),
  ],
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
      items: [
        item("pro", P.windowDays, P.windowDays),
        item("daily", P.dailyTenDays, P.dailyTenDays),
        item("exams", P.fullExams, P.fullExams),
      ],
    },
    finalReport: { id: "stand-in", total: 1230, testDate: "2027-05-01" },
    finalWhy: null,
  },
};

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

function Claim({ view, real }: { view: ProGuaranteeView; real: boolean }) {
  const router = useRouter();
  const s = view.standing;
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
          : s.earlier
            ? EARLIER.paid[claim.remedy ?? "pro-months"]
            : W.claim.paid;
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
          <p className={styles.note}>
            {s.satBy ? fill(W.satByDate, { date: sayDay(s.satBy) }) : W.satBy}
          </p>
        )}
        {real && <ScoreReportUpload kind="after" onReceived={() => router.refresh()} />}
      </div>
      {report && view.finalWhy && <Say>{W.why[view.finalWhy]}</Say>}
      {owed && (
        <div className={styles.block}>
          <p className={styles.note}>{s.earlier ? EARLIER.owed : W.claim.owed}</p>
          <button
            type="button"
            className={`${kit.go} ${styles.send}`}
            disabled={busy}
            onClick={() =>
              go(async () => {
                setProblem("");
                if (!real) return setSent(true);
                const r = await actionSendProClaim({ reportId: report.id }).catch(() => null);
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
  if (real ? sellsGuarantee(data) : params.get("gstate") === "sell")
    return <GuaranteeAd start={adStart(data)} satDates={real ? data.satDates : designSatDates()} />;
  if (!view) return null;
  // the counts were not read: said so, never drawn as nothing finished
  if (view.workUnread) return <DidntLoad />;
  const s = view.standing;
  // a Cohort seat opens before this plan's guarantee could be reached, and brings its own start: the placement exam
  const opens = s.phase === "no-start" && real && data.cohortOpens?.at;
  if (opens && Date.parse(opens) - Date.now() < P.windowDays * 864e5)
    return (
      <Group title={W.title}>
        <Say>{W.cohortFirst}</Say>
      </Group>
    );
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
        <GuaranteeRings s={s} note={done} />
      )}
      {ended && <Say tone="problem">{W.phase[s.phase]}</Say>}
      <Claim view={view} real={real} />
    </>
  );
}
