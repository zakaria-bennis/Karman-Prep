"use client";

// Settings, Guarantee, for a Cohort or Private student: the same rings as Pro's, with their own rules
// (src/lib/guarantee/claim-rules.ts, from offer.ts): what is counted, the SAT that closes it, what the family
// gets if the score falls short, and the claim. Read when the folder opens. The design page shows a stand-in:
//   ?gstate=...       none, working, behind, lost, high, owed, refused, sent, late
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import ScoreReportUpload from "@/components/score-report/ScoreReportUpload";
import { actionGuarantee, actionSendGuaranteeClaim } from "@/lib/guarantee/claim-actions";
import type { GuaranteeView } from "@/lib/guarantee/claim-rules";
import {
  CLAIM_WORDS as W,
  HIGHER,
  NO_GUARANTEE_LATE,
  chooseFor,
  gaugeName,
  givesFor,
  outcomesFor,
  satLine,
  todoFor,
  whyFor,
} from "@/lib/guarantee/claim-words";
import { PRO_WORDS, sayDay } from "@/lib/pro-guarantee/words";
import DidntLoad from "./DidntLoad";
import { Goal, Rings } from "./GuaranteeLooks";
import type { Plan } from "./plans";
import { usePortalData } from "./portalData";
import { programGuaranteeStandIn } from "./programGuaranteeStandIn";
import { Group, Row, Say } from "./settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guarantee.module.css";

const monthDay = (d: string) => sayDay(d).replace(/, \d{4}$/, "");

function Claim({
  v,
  real,
  again,
}: {
  v: GuaranteeView;
  real: boolean;
  /** Reads where they stand again. */
  again: () => void;
}) {
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, go] = useTransition();
  const { claim, report } = v;
  const refused = claim?.status === "refused" && !sent ? claim : null;
  if ((claim && !refused) || sent)
    return (
      <Group title={W.claim.title}>
        <Say tone="done">
          {claim?.status === "approved" && claim.remedy
            ? `Approved. ${givesFor({ remedy: claim.remedy, result: claim.result, plan: claim.plan })}`
            : W.claim.submitted}
        </Say>
      </Group>
    );
  const unread = v.why === "unread";
  const send = () =>
    go(async () => {
      setProblem("");
      if (!real) return setSent(true);
      const r = await actionSendGuaranteeClaim({ reportId: report!.id }).catch(() => null);
      if (r?.ok) {
        setSent(true);
        again();
      } else
        setProblem(
          r && !r.ok && r.why ? whyFor(r.why) : (r && !r.ok && r.error) || W.claim.errors.save
        );
    });
  return (
    <>
      {refused && (
        <Group title={W.claim.title}>
          <Say tone="problem">{W.claim.refused.replace("{reason}", refused.reason ?? "")}</Say>
          <div className={styles.block}>
            <p className={styles.note}>
              {W.claim.again}
              {v.takes.final ? ` ${W.claim.better}` : ""}
            </p>
          </div>
        </Group>
      )}
      {(report || ((v.afterSat || v.earlierSat) && v.takes.final)) && (
        <Group title={W.newScore}>
          {(report?.total || v.takes.final) && (
            <div className={styles.block}>
              {report?.total ? (
                <p className={styles.note}>
                  <b>{PRO_WORDS.read.replace("{total}", String(report.total))}</b>
                  {report.testDate
                    ? ` ${PRO_WORDS.readDate.replace("{date}", sayDay(report.testDate))}`
                    : ""}
                </p>
              ) : (
                <p className={styles.note}>
                  {v.earlierSat
                    ? W.earlier.replace("{day}", monthDay(v.earlierSat))
                    : W.send(v.plan)}
                </p>
              )}
            </div>
          )}
          {report && v.why && v.why !== "answered" && (
            <Say tone={v.why === "kept" ? "done" : undefined}>{whyFor(v.why)}</Say>
          )}
          {report && v.result && (
            <div className={styles.block}>
              <p className={styles.note}>
                {v.byHand ? (
                  W.byHand
                ) : (
                  <>
                    {W.owed[v.result]} <b>{chooseFor(v.result, v.plan)}</b>
                  </>
                )}
              </p>
              <button
                type="button"
                className={`${kit.go} ${styles.send}`}
                disabled={busy}
                onClick={send}
              >
                {busy ? W.claim.sending : refused ? W.claim.sendAgain : W.claim.send}
              </button>
              {problem && <Say tone="problem">{problem}</Say>}
            </div>
          )}
          {real && report && unread && (
            <div className={styles.block}>
              <ScoreReportUpload
                key={report.id}
                kind="after"
                report={{
                  id: report.id,
                  kind: "after",
                  uploadedAt: report.sentAt,
                  total: null,
                  readingWriting: null,
                  math: null,
                  testDate: report.testDate,
                  corrected: false,
                  locked: false,
                }}
                typing
                onReceived={again}
              />
            </div>
          )}
          {real && v.takes.final && (
            <div className={styles.block}>
              {/* an unread report has its own boxes above, so this one is ready for another file */}
              <ScoreReportUpload
                key={unread ? `after-${report?.id}` : "after"}
                kind="after"
                onReceived={again}
              />
            </div>
          )}
        </Group>
      )}
    </>
  );
}

function Standing({ v, real, again }: { v: GuaranteeView; real: boolean; again: () => void }) {
  if (v.late)
    return (
      <Group>
        <div className={styles.block}>
          <p className={styles.note}>
            {NO_GUARANTEE_LATE.after}{" "}
            <Link href="/terms#guarantee" className={styles.terms}>
              {W.terms}
            </Link>
          </p>
        </div>
      </Group>
    );
  const lost = v.state === "lost";
  // the start's own line says it already. Once it has ended, no work brings it back
  const behind = v.behind.filter((b) => b.key !== "baseline");
  const needs = behind.length > 0 && (
    <Group title={lost ? "Guarantee ended" : "Needs attention"}>
      {behind.map((b) => (
        <Row key={b.key} name={b.say} note={(!lost && todoFor(b, v.plan)) || undefined} />
      ))}
      {lost && <Say tone="problem">{W.lost}</Say>}
    </Group>
  );
  return (
    <>
      {lost && needs}
      {v.startState === "none" && (
        <Group title="Starting score">
          <div className={styles.block}>
            <p className={styles.note}>{v.takes.start ? W.noStart : whyFor("no-start")}</p>
            {!v.takes.start ? null : real ? (
              <ScoreReportUpload kind="before" onReceived={again} />
            ) : (
              <button type="button" className={`${kit.go} ${styles.send}`}>
                {PRO_WORDS.noStartButton}
              </button>
            )}
          </div>
        </Group>
      )}
      <Group>
        {v.start !== null && <Goal start={v.start} target={v.target ?? W.higher} />}
        {v.startState === "review" && (
          <p className={styles.foot}>{v.startWhy === "report" ? W.reviewReport : W.reviewOther}</p>
        )}
        {v.startState === "unknown" && <DidntLoad inline onRetry={again} />}
        <Rings
          rings={v.gauges.map((g) => ({
            key: g.key,
            name: gaugeName(g.key, v.plan),
            count: g.count ?? 0,
            of: g.of,
            done: g.done,
            ...(g.key === "practice"
              ? {
                  says: (g.count === null
                    ? ["0", "due so far"]
                    : [`${g.count}%`, `need ${g.of}%`]) as [string, string],
                }
              : {}),
          }))}
        />
        <p className={styles.then}>
          <span>{W.then}</span>
          <output>{satLine(v, monthDay)}</output>
        </p>
      </Group>
      {!lost && needs}
      <Claim v={v} real={real} again={again} />
      {/* what a result pays is not offered once the guarantee has ended */}
      {!v.claim && !lost && (
        <Group title={W.short}>
          {v.start !== null && v.target === null ? (
            <Row name={HIGHER} />
          ) : (
            outcomesFor(v.plan)
              .slice(1)
              .map((o) => <Row key={o.result} name={o.result} note={o.remedy} />)
          )}
          <div className={styles.block}>
            <p className={styles.note}>
              <Link href="/terms#guarantee" className={styles.terms}>
                {W.terms}
              </Link>
            </p>
          </div>
        </Group>
      )}
    </>
  );
}

export function ProgramGuarantee({ plan }: { plan: Plan }) {
  const real = usePortalData() !== null;
  const asked = useSearchParams()?.get("gstate") ?? "working";
  const [view, setView] = useState<GuaranteeView | null | "failed">(null);
  const [loading, setLoading] = useState(real);
  const load = useCallback(() => {
    if (!real) return;
    actionGuarantee({})
      .then((r) => setView(r.ok ? r.view : "failed"))
      .catch(() => setView("failed"))
      .finally(() => setLoading(false));
  }, [real]);
  useEffect(load, [load]);
  if (!real)
    return <Standing v={programGuaranteeStandIn(plan, asked)} real={false} again={() => {}} />;
  if (loading)
    return (
      <Group>
        <div className={styles.wait} role="status" aria-label="Loading" />
      </Group>
    );
  if (view === "failed" || !view) return <DidntLoad onRetry={load} />;
  return <Standing v={view} real again={load} />;
}
