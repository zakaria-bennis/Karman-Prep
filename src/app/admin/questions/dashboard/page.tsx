// ============================================================
// /admin/questions/dashboard — quality dashboard.
//
// Read-only aggregate view of every open finding in the bank,
// cut by severity / code / source_pdf / domain / source. Lets
// admin see at a glance:
//   · How clean is the bank right now?  (open vs total)
//   · Which audit codes fire most often?  (top 10)
//   · Which test/import batch has the most issues?  (by source_pdf)
//   · Which SAT domain has the most issues?  (by domain)
//
// Clicking a row drills into the Inspector worklist with that
// filter pre-applied (e.g. ?source_pdf=…&severity=BLOCKING),
// so the dashboard works as a "where do I start triage" funnel.
// ============================================================

import type { Metadata } from "next";
import Link from "next/link";
import {
  WbPage,
  WbPill,
  WbSection,
  WbStats,
  WbTable,
  type Tone,
} from "@/components/admin/workbench";
import { CLUSTER_BY_DOMAIN, type SATDomain } from "@/lib/question-bank/taxonomy";
import {
  selectQualityDashboardData,
  type QualityDashboardData,
} from "@/lib/supabase/queries/quiz/findings";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "Quality dashboard" };

const INSPECT = "/admin/questions/inspect";
/** A code ("likely_wrong") as words. */
const plain = (code: string) => code.replace(/_/g, " ").replace(/^./, (a) => a.toUpperCase());
const n = (value: number) => value.toLocaleString("en-US");

const SEVERITY: Record<string, { label: string; tone: Tone }> = {
  BLOCKING: { label: "Blocking", tone: "fail" },
  WARNING: { label: "Warning", tone: "warn" },
  NOTICE: { label: "Notice", tone: "neutral" },
};

type CodeRow = QualityDashboardData["top_codes"][number];
type SourceRow = QualityDashboardData["by_source"][number];
type PdfRow = QualityDashboardData["by_source_pdf"][number];
type DomainRow = QualityDashboardData["by_domain"][number];

const CELL = { minWidth: 0, overflowWrap: "anywhere" } as const;

export default async function QualityDashboardPage() {
  await adminPage();
  const data = await selectQualityDashboardData();

  const cleanPct =
    data.totals.questions_clean + data.totals.questions_affected > 0
      ? Math.round(
          (data.totals.questions_clean /
            (data.totals.questions_clean + data.totals.questions_affected)) *
            100
        )
      : 0;
  const resolvedPct =
    data.totals.total_findings > 0
      ? Math.round((data.totals.resolved / data.totals.total_findings) * 100)
      : 0;

  const never = data.totals.total_findings === 0;

  return (
    <WbPage
      title="Problem totals"
      summary="Every problem found in the questions. Open a row to see its questions."
      actions={
        <Link className="wb-btn" href={INSPECT}>
          Problems found
        </Link>
      }
    >
      {/* a checker writes only what it finds, so an empty list cannot tell "clean" from "never looked" */}
      {never ? (
        <p className="wb-alert">
          Nothing has been checked yet, so these zeros do not mean the questions are right.
        </p>
      ) : (
        data.totals.open === 0 && (
          <p className="wb-alert" data-tone="ok">
            Every problem found so far is fixed.
          </p>
        )
      )}

      <WbStats
        items={[
          {
            label: never
              ? "Open problems"
              : `Open problems, ${n(data.totals.resolved)} fixed (${resolvedPct}%)`,
            value: n(data.totals.open),
          },
          {
            label: `Blocking, ${n(data.totals.warning_open)} warning, ${n(data.totals.notice_open)} notice`,
            value: n(data.totals.blocking_open),
          },
          {
            label: never
              ? "Questions with a problem"
              : `Questions with a problem, ${n(data.totals.questions_clean)} with none found (${cleanPct}%)`,
            value: n(data.totals.questions_affected),
          },
          {
            label: "Kinds of problem",
            value: n(data.totals.unique_codes),
          },
        ]}
      />

      {!never && (
        <div className="wb-grid" data-columns="2">
          <WbSection title="Most common problems">
            <WbTable<CodeRow>
              caption="Most common problems"
              rows={data.top_codes}
              rowKey={(c) => c.code}
              empty="No problems found."
              columns={[
                {
                  key: "code",
                  label: "Problem",
                  cell: (c) => (
                    <span style={CELL}>
                      {plain(c.code)}
                      <small>{plain(c.category)}</small>
                    </span>
                  ),
                },
                {
                  key: "severity",
                  label: "How bad",
                  cell: (c) => {
                    const sev = SEVERITY[c.severity] ?? { label: c.severity, tone: "neutral" };
                    return <WbPill tone={sev.tone}>{sev.label}</WbPill>;
                  },
                },
                { key: "open", label: "Open", numeric: true, cell: (c) => n(c.open) },
                {
                  key: "resolved",
                  label: "Fixed",
                  numeric: true,
                  cell: (c) => (c.resolved > 0 ? n(c.resolved) : "—"),
                },
              ]}
            />
          </WbSection>

          <WbSection title="By who found them">
            <WbTable<SourceRow>
              caption="Problems by who found them"
              rows={data.by_source}
              rowKey={(s) => s.source}
              empty="No problems found yet."
              columns={[
                {
                  key: "source",
                  label: "Source",
                  cell: (s) => (
                    <Link href={`${INSPECT}?source=${s.source}`}>
                      {s.source === "auditor" ? "The rules" : "The AI check"}
                    </Link>
                  ),
                },
                { key: "open", label: "Open", numeric: true, cell: (s) => n(s.open) },
                {
                  key: "resolved",
                  label: "Fixed",
                  numeric: true,
                  cell: (s) => (s.resolved > 0 ? n(s.resolved) : "—"),
                },
              ]}
            />
          </WbSection>

          <WbSection title="By file">
            <WbTable<PdfRow>
              caption="Problems by file"
              rows={data.by_source_pdf}
              rowKey={(p) => p.source_pdf}
              empty="No problems found."
              columns={[
                {
                  key: "pdf",
                  label: "File",
                  cell: (p) => (
                    <span style={CELL}>
                      <Link
                        href={`${INSPECT}?source_pdf=${encodeURIComponent(p.source_pdf)}`}
                        title={p.source_pdf}
                      >
                        {p.source_pdf}
                      </Link>
                      <small>
                        {n(p.questions_affected)} of {n(p.total_questions)}{" "}
                        {p.total_questions === 1 ? "question" : "questions"} with one,{" "}
                        {p.total_questions > 0
                          ? Math.round(
                              ((p.total_questions - p.questions_affected) / p.total_questions) * 100
                            )
                          : 0}
                        % with none found
                      </small>
                    </span>
                  ),
                },
                {
                  key: "blocking",
                  label: "Blocking",
                  numeric: true,
                  cell: (p) =>
                    p.blocking > 0 ? <WbPill tone="fail">{n(p.blocking)}</WbPill> : "—",
                },
                { key: "open", label: "Open", numeric: true, cell: (p) => n(p.open) },
              ]}
            />
          </WbSection>

          <WbSection title="By SAT domain">
            <WbTable<DomainRow>
              caption="Problems by SAT domain"
              rows={data.by_domain}
              rowKey={(d) => d.domain}
              empty="No problems found."
              columns={[
                {
                  key: "domain",
                  label: "Domain",
                  cell: (d) => (
                    <span style={CELL}>
                      <Link href={`${INSPECT}?domain=${encodeURIComponent(d.domain)}`}>
                        {CLUSTER_BY_DOMAIN[d.domain as SATDomain] ?? d.domain}
                      </Link>
                      <small>
                        {n(d.questions_affected)}{" "}
                        {d.questions_affected === 1 ? "question" : "questions"} with one
                      </small>
                    </span>
                  ),
                },
                {
                  key: "blocking",
                  label: "Blocking",
                  numeric: true,
                  cell: (d) =>
                    d.blocking > 0 ? <WbPill tone="fail">{n(d.blocking)}</WbPill> : "—",
                },
                { key: "open", label: "Open", numeric: true, cell: (d) => n(d.open) },
              ]}
            />
          </WbSection>
        </div>
      )}
    </WbPage>
  );
}
