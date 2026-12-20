"use client";

// The way into a Cohort or Private portal (founder, 2026-11-28): a student who already has a real SAT
// score uploads the score report; one who has none takes the placement exam, due on a real day for a
// cohort (lib/exams/placement-due.ts). One link swaps between the two. It replaces the old landing at
// the end of the seat's questions, and opens the portal for a new Cohort or Private student
// (Entry.tsx in the portal). It draws no glass of its own: the host's card holds it.
// Words: lib/score-reports/copy.ts.
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { formatDueDay } from "@/lib/exams/placement-due";
import { examPath, PLACEMENT_FORM } from "@/lib/exams/placement";
import { SCORE_REPORT } from "@/lib/score-reports/copy";
import type { ReportForStudent } from "@/lib/score-reports/rules";
import ScoreReportUpload, { fillFor } from "./ScoreReportUpload";
import styles from "./entry.module.css";

const W = SCORE_REPORT.entry;

export default function EntryStep({
  hasScore,
  due,
  name = null,
  seat,
  placementOpen = false,
  report = null,
  headingLevel = 2,
  onReceived,
  onSwap,
}: {
  /** An SAT score was given, so the report comes first. */
  hasScore: boolean;
  /** "YYYY-MM-DD", or null when there is no due day (Private, or no cohort chosen yet). */
  due: string | null;
  /** The student's first name when someone else reads (a parent on the seat's page). */
  name?: string | null;
  /** The seat's link, on the seat's page. Without it, this is the portal: the exam can start here. */
  seat?: string;
  placementOpen?: boolean;
  report?: ReportForStudent | null;
  headingLevel?: 1 | 2;
  onReceived?: (report: ReportForStudent) => void;
  /** Told when the student swaps between the report and the exam (true: the report). */
  onSwap?: (upload: boolean) => void;
}) {
  const fill = fillFor(name);
  const [upload, setPath] = useState(hasScore || report !== null);
  const setUpload = (next: boolean) => {
    setPath(next);
    onSwap?.(next);
  };
  const H = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className={styles.entry}>
      {upload ? (
        <>
          <H className={styles.title}>{W.reportTitle}</H>
          {report ? null : <p className={styles.text}>{fill(W.reportText)}</p>}
          <ScoreReportUpload
            kind="before"
            seat={seat}
            name={name}
            report={report}
            onReceived={onReceived}
          />
          {report ? null : (
            <button type="button" className={styles.swap} onClick={() => setUpload(false)}>
              {W.toPlacement}
            </button>
          )}
        </>
      ) : (
        <>
          <H className={styles.title}>{W.placementTitle}</H>
          {due ? <p className={styles.due}>{W.due.replace("{date}", formatDueDay(due))}</p> : null}
          <p className={styles.text}>{fill(seat ? W.placementTextSeat : W.placementText)}</p>
          {seat ? null : (
            <a className={`${kit.go} ${styles.go}`} href={examPath(PLACEMENT_FORM)}>
              {placementOpen ? W.resume : W.start}
            </a>
          )}
          <button type="button" className={styles.swap} onClick={() => setUpload(true)}>
            {W.toReport}
          </button>
        </>
      )}
    </div>
  );
}
