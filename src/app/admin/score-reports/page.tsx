// ============================================================
// /admin/score-reports: every SAT score report a Cohort or Private
// student uploaded (src/lib/score-reports), the ones needing a look
// first. The automatic check reads the scores with Claude and checks
// the file for edits; its verdict is a suggestion. Open the PDF, then
// mark it real or fake: that settles it.
// ============================================================

import type { Metadata } from "next";
import { WbPage, WbPill, WbStats, WbTable, formatDate } from "@/components/admin/workbench";
import { adminReports, type ReportForAdmin } from "@/lib/score-reports/store";
import { ReviewButtons } from "./ReviewButtons";

export const metadata: Metadata = { title: "Score reports | Karman admin" };
export const dynamic = "force-dynamic";

const scores = (r: ReportForAdmin) =>
  r.total === null
    ? "Not read"
    : r.readingWriting !== null && r.math !== null
      ? `${r.total} (${r.readingWriting} + ${r.math})`
      : String(r.total);

export default async function ScoreReportsPage() {
  const reports = await adminReports();
  const look = reports.filter((r) => !r.reviewVerdict && r.verdict !== "looks-real").length;
  return (
    <WbPage
      title="Score reports"
      summary="Starting and final SAT score reports. The automatic check is a suggestion: open the PDF and decide."
    >
      <WbStats
        items={[
          { label: "Need a look", value: look },
          { label: "Uploaded", value: reports.length },
        ]}
      />
      <WbTable
        caption="Score reports"
        rows={reports}
        rowKey={(r) => r.id}
        empty="No score reports yet."
        columns={[
          {
            key: "who",
            label: "Student",
            cell: (r) => (
              <>
                <b>{r.studentName ?? "Unknown"}</b>
                {r.readName ? <div>On the report: {r.readName}</div> : null}
              </>
            ),
          },
          { key: "kind", label: "Kind", cell: (r) => (r.kind === "before" ? "Starting" : "Final") },
          {
            key: "scores",
            label: "Scores",
            cell: (r) => (
              <>
                {scores(r)}
                {r.corrected ? <div>Typed in by the student</div> : null}
                {r.testDate ? <div>Test {r.testDate}</div> : null}
              </>
            ),
          },
          {
            key: "check",
            label: "Check",
            cell: (r) => (
              <>
                <WbPill tone={r.verdict === "looks-real" ? "ok" : r.verdict ? "warn" : "neutral"}>
                  {r.verdict === "looks-real"
                    ? "Looks real"
                    : r.verdict
                      ? "Needs a look"
                      : "Not checked"}
                </WbPill>
                {r.flags.length ? (
                  <ul>
                    {r.flags.map((f, i) => (
                      <li key={i}>{f.say}</li>
                    ))}
                  </ul>
                ) : null}
                {r.note ? <div>{r.note}</div> : null}
              </>
            ),
          },
          { key: "when", label: "Uploaded", cell: (r) => formatDate(r.uploadedAt) },
          {
            key: "decide",
            label: "Decision",
            cell: (r) => (
              <>
                {r.link ? (
                  <a href={r.link} target="_blank" rel="noreferrer">
                    Open PDF
                  </a>
                ) : null}
                <ReviewButtons id={r.id} verdict={r.reviewVerdict} />
              </>
            ),
          },
        ]}
      />
    </WbPage>
  );
}
