// ============================================================
// Inspector-UI selectors and mutations for question_findings.
//
// Populated by scripts/question-audit/ingest-findings.mjs from
// audit-out/audit-report.json (deterministic) + grader-report.json
// (LLM). Read by /admin/questions/inspect to power the worklist
// + per-question detail pages.
// ============================================================

import { cache } from "react";
import { pageAt } from "@/lib/admin/question-list";
import { readAll } from "@/lib/db/read-all";
import { createAdminClient } from "@/lib/supabase/server";
import type { QuizQuestionWithChoices } from "@/types/quiz";

export type FindingSeverity = "BLOCKING" | "WARNING" | "NOTICE";
export type FindingSource = "auditor" | "grader";

export interface QuestionFinding {
  id: string;
  question_id: string;
  source: FindingSource;
  severity: FindingSeverity;
  category: string;
  code: string;
  message: string;
  value: string | null;
  detail: Record<string, unknown> | null;
  resolved_at: string | null;
  resolved_by: string | null;
  resolved_note: string | null;
  created_at: string;
}

/** One row of the Inspector worklist: a question + its findings
 *  rolled up to severity counts. */
export interface InspectorRow {
  question_id: string;
  source_pdf: string | null;
  source_page: number | null;
  domain: string | null;
  concept_slug: string | null;
  /** Its name, as every admin page shows it (skillNames). */
  skill?: string | null;
  import_status: string | null;
  is_live: boolean | null;
  question_text: string;
  blocking_count: number;
  warning_count: number;
  notice_count: number;
  total_count: number;
  worst_severity: FindingSeverity;
  // Newest finding's category — gives a one-glance hint of what's wrong.
  latest_category: string | null;
}

export interface InspectorFilter {
  severity?: FindingSeverity;
  source?: FindingSource;
  category?: string;
  source_pdf?: string;
  domain?: string;
  include_resolved?: boolean;
  // Free-text search against question_text. Slow on large tables;
  // we use ILIKE so it's bound to a prefix-match index when possible.
  q?: string;
}

const SEVERITY_RANK = { BLOCKING: 3, WARNING: 2, NOTICE: 1 } as const;
const IN_CHUNK_SIZE = 100;

function chunkIds(ids: string[]): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IN_CHUNK_SIZE) chunks.push(ids.slice(i, i + IN_CHUNK_SIZE));
  return chunks;
}

type FindingRow = {
  question_id: string;
  source: FindingSource;
  severity: FindingSeverity;
  category: string;
  code: string;
};

/** Findings, read in pages: one read hands back 1,000 at most. */
const readFindings = (withResolved: boolean) =>
  readAll<FindingRow>((from, to) => {
    const q = createAdminClient()
      .from("question_findings")
      .select("question_id, source, severity, category, code");
    return (withResolved ? q : q.is("resolved_at", null)).order("id").range(from, to);
  });

/** Every open finding, read once for the whole Inspector page: its list, its numbers and its filters. */
const openFindings = cache(() => readFindings(false));

const idsOf = (rows: Array<{ question_id: string }>) => [
  ...new Set(rows.map((r) => r.question_id)),
];

interface QuestionFacts {
  id: string;
  source_pdf: string | null;
  source_page: number | null;
  domain: string | null;
  concept_slug: string | null;
  import_status: string | null;
  is_live: boolean | null;
}

/** Where these questions come from, without their text, a few ids at a time (they travel in the address) and
 *  a few reads at once. `words` keeps only the questions whose text holds them. */
async function questionFacts(ids: string[], words?: string): Promise<QuestionFacts[]> {
  const db = createAdminClient();
  const chunks = chunkIds(ids);
  const out: QuestionFacts[] = [];
  for (let i = 0; i < chunks.length; i += 6) {
    const read = await Promise.all(
      chunks.slice(i, i + 6).map((some) => {
        const q = db
          .from("quiz_questions")
          .select("id, source_pdf, source_page, domain, concept_slug, import_status, is_live")
          .in("id", some);
        return words ? q.ilike("question_text", `%${words}%`) : q;
      })
    );
    for (const { data, error } of read) {
      if (error) throw error;
      out.push(...(data ?? []));
    }
  }
  return out;
}

const openQuestions = cache(async () => questionFacts(idsOf(await openFindings())));

/** The ids of every question of one file. */
const idsOfFile = cache(async (file: string) => {
  const rows = await readAll<{ id: string }>((from, to) =>
    createAdminClient()
      .from("quiz_questions")
      .select("id")
      .eq("source_pdf", file)
      .order("id")
      .range(from, to)
  );
  return new Set(rows.map((r) => r.id));
});

export interface InspectorPage {
  rows: InspectorRow[];
  /** Every question that matches, on all pages. */
  total: number;
  page: number;
  pages: number;
}

/** The worklist — one row per question that has at least one finding
 *  matching the filter. Sorted by worst severity descending, then
 *  total count descending, one page at a time with the true count.
 *  Used by /admin/questions/inspect. */
export async function selectInspectorWorklist(
  filter: InspectorFilter,
  wanted: number
): Promise<InspectorPage> {
  const all = await (filter.include_resolved ? readFindings(true) : openFindings());
  const findings = all.filter(
    (f) =>
      (!filter.severity || f.severity === filter.severity) &&
      (!filter.source || f.source === filter.source) &&
      (!filter.category || f.category === filter.category)
  );

  // Aggregate per question_id
  const agg = new Map<
    string,
    { blocking: number; warning: number; notice: number; latest: string }
  >();
  for (const f of findings) {
    const a = agg.get(f.question_id) ?? { blocking: 0, warning: 0, notice: 0, latest: "" };
    if (f.severity === "BLOCKING") a.blocking++;
    else if (f.severity === "WARNING") a.warning++;
    else a.notice++;
    a.latest = f.category;
    agg.set(f.question_id, a);
  }

  const facts =
    filter.q || filter.include_resolved
      ? await questionFacts([...agg.keys()], filter.q)
      : await openQuestions();
  const sorted = facts
    .filter(
      (q) =>
        agg.has(q.id) &&
        (!filter.source_pdf || q.source_pdf === filter.source_pdf) &&
        (!filter.domain || q.domain === filter.domain)
    )
    .map((q) => {
      const a = agg.get(q.id)!;
      const worst: FindingSeverity =
        a.blocking > 0 ? "BLOCKING" : a.warning > 0 ? "WARNING" : "NOTICE";
      return { q, a, worst, total: a.blocking + a.warning + a.notice };
    })
    // the id last, so that no question shows on two pages
    .sort(
      (x, y) =>
        SEVERITY_RANK[y.worst] - SEVERITY_RANK[x.worst] ||
        y.total - x.total ||
        (x.q.id < y.q.id ? -1 : 1)
    );

  const { page, pages, from, to } = pageAt(sorted.length, wanted);
  const shown = sorted.slice(from, to + 1);
  if (shown.length === 0) return { rows: [], total: 0, page, pages };
  // the words of this page's questions only
  const { data, error } = await createAdminClient()
    .from("quiz_questions")
    .select("id, question_text")
    .in(
      "id",
      shown.map((r) => r.q.id)
    );
  if (error) throw error;
  const text = new Map((data ?? []).map((r) => [r.id, r.question_text]));
  const rows = shown.map(({ q: { id, ...q }, a, worst, total }) => ({
    question_id: id,
    ...q,
    question_text: text.get(id) ?? "",
    blocking_count: a.blocking,
    warning_count: a.warning,
    notice_count: a.notice,
    total_count: total,
    worst_severity: worst,
    latest_category: a.latest,
  }));
  return { rows, total: sorted.length, page, pages };
}

/** All findings for a single question, ordered by severity desc.
 *  Used by the detail page. */
export async function selectFindingsForQuestion(
  questionId: string,
  opts: { include_resolved?: boolean } = {}
): Promise<QuestionFinding[]> {
  const supabase = createAdminClient();
  let q = supabase.from("question_findings").select("*").eq("question_id", questionId);
  if (!opts.include_resolved) q = q.is("resolved_at", null);
  const { data, error } = await q.order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as QuestionFinding[];
  rows.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  return rows;
}

/** Inspector summary counts — used in the header bar. */
export interface InspectorSummary {
  total_findings: number;
  questions_with_findings: number;
  blocking: number;
  warning: number;
  notice: number;
  unique_codes: number;
}

export async function selectInspectorSummary(
  opts: { sourcePdf?: string } = {}
): Promise<InspectorSummary> {
  const [open, inFile] = await Promise.all([
    openFindings(),
    opts.sourcePdf ? idsOfFile(opts.sourcePdf) : null,
  ]);
  const rows = inFile ? open.filter((f) => inFile.has(f.question_id)) : open;
  const qids = new Set<string>();
  const codes = new Set<string>();
  let blocking = 0,
    warning = 0,
    notice = 0;
  for (const r of rows) {
    qids.add(r.question_id);
    codes.add(r.code);
    if (r.severity === "BLOCKING") blocking++;
    else if (r.severity === "WARNING") warning++;
    else notice++;
  }
  return {
    total_findings: rows.length,
    questions_with_findings: qids.size,
    blocking,
    warning,
    notice,
    unique_codes: codes.size,
  };
}

// ── Recent activity (audit diff) ────────────────────────────
// "What changed since last X?" — counts of findings created or
// resolved in the past 24h / 7d. Renders as a small bar above the
// Inspector worklist so the admin can spot a fresh audit run at
// a glance + measure triage progress (resolutions outpacing new
// findings = winning).

export interface RecentActivity {
  /** Hours covered by the snapshot (24 or 168). */
  hours: number;
  /** Findings created (any source) within the window. */
  new_findings: number;
  new_blocking: number;
  new_warning: number;
  new_notice: number;
  /** Findings resolved within the window. */
  resolved_findings: number;
  /** Net change: new - resolved. Positive = backlog growing. */
  net_change: number;
}

export async function selectRecentActivity(
  hours: number,
  opts: { sourcePdf?: string } = {}
): Promise<RecentActivity> {
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();
  const read = (column: "created_at" | "resolved_at") =>
    readAll<{ question_id: string; severity: FindingSeverity }>((from, to) =>
      createAdminClient()
        .from("question_findings")
        .select("question_id, severity")
        .gte(column, since)
        .order("id")
        .range(from, to)
    );
  // the findings table does not carry the file: it is on the question
  const [created, resolved, inFile] = await Promise.all([
    read("created_at"),
    read("resolved_at"),
    opts.sourcePdf ? idsOfFile(opts.sourcePdf) : null,
  ]);
  const here = (f: { question_id: string }) => !inFile || inFile.has(f.question_id);
  const fresh = created.filter(here);
  const done = resolved.filter(here).length;
  const of = (severity: FindingSeverity) => fresh.filter((f) => f.severity === severity).length;
  return {
    hours,
    new_findings: fresh.length,
    new_blocking: of("BLOCKING"),
    new_warning: of("WARNING"),
    new_notice: of("NOTICE"),
    resolved_findings: done,
    net_change: fresh.length - done,
  };
}

/** A single row + its choices + its findings — for the detail page. */
export async function selectQuestionForInspection(questionId: string): Promise<{
  question: QuizQuestionWithChoices;
  findings: QuestionFinding[];
} | null> {
  const supabase = createAdminClient();
  const { data: q, error } = await supabase
    .from("quiz_questions")
    .select("*, servable, answer_choices(*)")
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw error;
  if (!q) return null;
  const findings = await selectFindingsForQuestion(questionId);
  return { question: q as unknown as QuizQuestionWithChoices, findings };
}

// ── Quality Dashboard data ────────────────────────────────
// Aggregate view of finding counts cut by severity / code /
// source_pdf / domain. Drives /admin/questions/dashboard.
//
// Every finding is read in pages and aggregated here; the bank's
// questions are only counted, never read.

export interface QualityDashboardData {
  /** Top counts to display at the top of the page. */
  totals: {
    total_findings: number;
    open: number;
    resolved: number;
    blocking_open: number;
    warning_open: number;
    notice_open: number;
    questions_affected: number;
    questions_clean: number;
    unique_codes: number;
  };
  /** Top 10 finding codes by open-count, with severity for color. */
  top_codes: Array<{
    code: string;
    category: string;
    severity: FindingSeverity;
    open: number;
    resolved: number;
  }>;
  /** Findings grouped by source_pdf (test batch): the ten with the most open. */
  by_source_pdf: Array<{
    source_pdf: string;
    open: number;
    blocking: number;
    questions_affected: number;
    total_questions: number;
  }>;
  /** Findings grouped by SAT domain. */
  by_domain: Array<{
    domain: string;
    open: number;
    blocking: number;
    questions_affected: number;
  }>;
  /** Findings grouped by source (auditor vs grader). */
  by_source: Array<{
    source: FindingSource;
    open: number;
    resolved: number;
  }>;
}

export async function selectQualityDashboardData(): Promise<QualityDashboardData> {
  const supabase = createAdminClient();

  // 1. Every finding (open + resolved), read in pages: one read hands back 1,000 at most.
  const allFindings = await readAll((from, to) =>
    supabase
      .from("question_findings")
      .select("question_id, source, severity, category, code, resolved_at")
      .order("id")
      .range(from, to)
  );

  // 2. The file and domain of each question with an open finding, and how many questions there are in
  //    all, counted without reading them.
  const [facts, counted] = await Promise.all([
    questionFacts(idsOf(allFindings.filter((f) => !f.resolved_at))),
    supabase.from("quiz_questions").select("id", { count: "exact", head: true }),
  ]);
  if (counted.error) throw counted.error;
  const qById = new Map(facts.map((q) => [q.id, { source_pdf: q.source_pdf, domain: q.domain }]));

  // ── Aggregate ──
  let open = 0,
    resolved = 0,
    blockingOpen = 0,
    warningOpen = 0,
    noticeOpen = 0;
  const questionsAffected = new Set<string>();
  const uniqueCodes = new Set<string>();
  // (code → {severity, category, open, resolved})
  type CodeAgg = {
    code: string;
    category: string;
    severity: FindingSeverity;
    open: number;
    resolved: number;
  };
  const byCode = new Map<string, CodeAgg>();
  // (source_pdf → {open, blocking, qids})
  const byPdf = new Map<string, { open: number; blocking: number; qids: Set<string> }>();
  const byDomain = new Map<string, { open: number; blocking: number; qids: Set<string> }>();
  const bySource = new Map<FindingSource, { open: number; resolved: number }>();

  for (const f of allFindings) {
    const isOpen = !f.resolved_at;
    uniqueCodes.add(f.code);
    if (isOpen) {
      open++;
      questionsAffected.add(f.question_id);
      if (f.severity === "BLOCKING") blockingOpen++;
      else if (f.severity === "WARNING") warningOpen++;
      else noticeOpen++;
    } else {
      resolved++;
    }
    // by_code
    if (!byCode.has(f.code)) {
      byCode.set(f.code, {
        code: f.code,
        category: f.category,
        severity: f.severity as FindingSeverity,
        open: 0,
        resolved: 0,
      });
    }
    const c = byCode.get(f.code)!;
    if (isOpen) c.open++;
    else c.resolved++;

    // by_source
    if (!bySource.has(f.source as FindingSource)) {
      bySource.set(f.source as FindingSource, { open: 0, resolved: 0 });
    }
    const s = bySource.get(f.source as FindingSource)!;
    if (isOpen) s.open++;
    else s.resolved++;

    // by_source_pdf + by_domain — only for open findings
    if (isOpen) {
      const q = qById.get(f.question_id);
      const pdf = q?.source_pdf ?? "(no source_pdf)";
      if (!byPdf.has(pdf)) byPdf.set(pdf, { open: 0, blocking: 0, qids: new Set() });
      const pa = byPdf.get(pdf)!;
      pa.open++;
      if (f.severity === "BLOCKING") pa.blocking++;
      pa.qids.add(f.question_id);

      const domain = q?.domain ?? "(no domain)";
      if (!byDomain.has(domain)) byDomain.set(domain, { open: 0, blocking: 0, qids: new Set() });
      const da = byDomain.get(domain)!;
      da.open++;
      if (f.severity === "BLOCKING") da.blocking++;
      da.qids.add(f.question_id);
    }
  }

  const topCodes = [...byCode.values()].sort((a, b) => b.open - a.open).slice(0, 10);

  // the files the page lists, each with how many questions it holds
  const worst = [...byPdf.entries()].sort((a, b) => b[1].open - a[1].open).slice(0, 10);
  const bySourcePdf = await Promise.all(
    worst.map(async ([source_pdf, v]) => {
      const { count, error } = await supabase
        .from("quiz_questions")
        .select("id", { count: "exact", head: true })
        .eq("source_pdf", source_pdf);
      if (error) throw error;
      return {
        source_pdf,
        open: v.open,
        blocking: v.blocking,
        questions_affected: v.qids.size,
        total_questions: count || v.qids.size,
      };
    })
  );

  const byDomainArr = [...byDomain.entries()]
    .map(([domain, v]) => ({
      domain,
      open: v.open,
      blocking: v.blocking,
      questions_affected: v.qids.size,
    }))
    .sort((a, b) => b.open - a.open);

  const bySourceArr: QualityDashboardData["by_source"] = [];
  for (const [source, v] of bySource.entries()) {
    bySourceArr.push({ source, open: v.open, resolved: v.resolved });
  }
  bySourceArr.sort((a, b) => b.open - a.open);

  const totalQuestions = counted.count ?? 0;
  return {
    totals: {
      total_findings: allFindings.length,
      open,
      resolved,
      blocking_open: blockingOpen,
      warning_open: warningOpen,
      notice_open: noticeOpen,
      questions_affected: questionsAffected.size,
      questions_clean: Math.max(0, totalQuestions - questionsAffected.size),
      unique_codes: uniqueCodes.size,
    },
    top_codes: topCodes,
    by_source_pdf: bySourcePdf,
    by_domain: byDomainArr,
    by_source: bySourceArr,
  };
}

/** Distinct values for filter dropdowns. */
export async function selectInspectorFilterOptions(): Promise<{
  source_pdfs: string[];
  categories: string[];
}> {
  const [open, questions] = await Promise.all([openFindings(), openQuestions()]);
  return {
    source_pdfs: [...new Set(questions.flatMap((q) => q.source_pdf ?? []))].sort(),
    categories: [...new Set(open.map((f) => f.category))].sort(),
  };
}
