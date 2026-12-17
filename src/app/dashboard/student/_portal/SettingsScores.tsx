"use client";

// Settings, SAT: a Cohort or Private student's score reports (founder, 2026-11-28: uploaded "after
// they purchased ... as well as after they get their scores back"). The starting score, from the
// report or the placement exam, and the upload for the new scores once they come back. Only the
// scores read are shown, never the check behind them. Words: lib/score-reports/copy.ts.
import ScoreReportUpload from "@/components/score-report/ScoreReportUpload";
import { SCORE_REPORT } from "@/lib/score-reports/copy";
import { usePortalData } from "./portalData";
import { Group, Row } from "./settingsControls";
import styles from "./settings.module.css";

const W = SCORE_REPORT.after;

export function ScoreReports() {
  const entry = usePortalData()?.entry;
  if (!entry) return null;
  const before = entry.reports.find((r) => r.kind === "before") ?? null;
  const after = entry.reports.find((r) => r.kind === "after") ?? null;
  return (
    <Group title={W.title}>
      {before?.total ? <Row name={W.before} value={String(before.total)} /> : null}
      <div className={styles.row}>
        {after ? null : <p className={styles.scoreNote}>{W.text.replaceAll("{your}", "your")}</p>}
        <ScoreReportUpload kind="after" report={after} />
      </div>
    </Group>
  );
}
