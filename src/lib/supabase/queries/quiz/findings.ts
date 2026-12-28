// ============================================================
// Inspector-UI selectors and mutations for question_findings.
//
// Populated by scripts/question-audit/ingest-findings.mjs from
// audit-out/audit-report.json (deterministic) + grader-report.json
// (LLM). Read by /admin/questions/inspect to power the worklist
// + per-question detail pages.
// ============================================================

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

/** The worklist — one row per question that has at least one finding
 *  matching the filter. Sorted by worst severity descending, then
 *  total count descending. Used by /admin/questions/inspect. */
export async function selectInspectorWorklist(
  filter: InspectorFilter = {}
): Promise<InspectorRow[]> {
  const supabase = createAdminClient();

  // Build the findings filter
  let fq = supabase.from("question_findings").select("question_id, severity, category, source");
  if (!filter.include_resolved) fq = fq.is("resolved_at", null);
  if (filter.severity) fq = fq.eq("severity", filter.severity);
  if (filter.source) fq = fq.eq("source", filter.source);
  if (filter.category) fq = fq.eq("category", filter.category);

  const { data: findings, error } = await fq;
  if (error) throw error;

  // Aggregate per question_id
  const agg = new Map<
    string,
    { blocking: number; warning: number; notice: number; latest: string }
  >();
  for (const f of findings ?? []) {
    if (!agg.has(f.question_id)) {
      agg.set(f.question_id, { blocking: 0, warning: 0, notice: 0, latest: f.category });
    }
    const a = agg.get(f.question_id)!;
    if (f.severity === "BLOCKING") a.blocking++;
    else if (f.severity === "WARNING") a.warning++;
    else a.notice++;
    a.latest = f.category;
  }

  if (agg.size === 0) return [];

  // Pull matching quiz_questions. Chunk the ID filter so large
  // finding backlogs do not produce request URLs over Undici's
  // header/request limits in local dev or Cloudflare.
  const questions: Array<{
    id: string;
    source_pdf: string | null;
    source_page: number | null;
    domain: string | null;
    concept_slug: string | null;
    import_status: string | null;
    is_live: boolean | null;
    question_text: string;
  }> = [];
  for (const idChunk of chunkIds([...agg.keys()])) {
    let qq = supabase
      .from("quiz_questions")
      .select(
        "id, source_pdf, source_page, domain, concept_slug, import_status, is_live, question_text"
      )
      .in("id", idChunk);
    if (filter.source_pdf) qq = qq.eq("source_pdf", filter.source_pdf);
    if (filter.domain) qq = qq.eq("domain", filter.domain);
    if (filter.q) qq = qq.ilike("question_text", `%${filter.q}%`);

    const { data: qData, error: qerr } = await qq;
    if (qerr) throw qerr;
    questions.push(...(qData ?? []));
  }

  const rows: InspectorRow[] = (questions ?? []).map((q) => {
    const a = agg.get(q.id)!;
    const worst: FindingSeverity =
      a.blocking > 0 ? "BLOCKING" : a.warning > 0 ? "WARNING" : "NOTICE";
    return {
      question_id: q.id,
      source_pdf: q.source_pdf,
      source_page: q.source_page,
      domain: q.domain,
      concept_slug: q.concept_slug,
      import_status: q.import_status,
      is_live: q.is_live,
      question_text: q.question_text,
      blocking_count: a.blocking,
      warning_count: a.warning,
      notice_count: a.notice,
      total_count: a.blocking + a.warning + a.notice,
      worst_severity: worst,
      latest_category: a.latest,
    };
  });

  rows.sort((a, b) => {
    const sa = SEVERITY_RANK[a.worst_severity];
    const sb = SEVERITY_RANK[b.worst_severity];
    if (sa !== sb) return sb - sa;
    return b.total_count - a.total_count;
  });

  return rows;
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
  const supabase = createAdminClient();

  // When scoped, look up the question ids for that source_pdf first
  // and `.in()` the findings query. Same pattern as selectRecentActivity.
  let qidsFilter: string[] | null = null;
  if (opts.sourcePdf) {
    const { data: qs, error: qErr } = await supabase
      .from("quiz_questions")
      .select("id")
      .eq("source_pdf", opts.sourcePdf);
    if (qErr) throw qErr;
    qidsFilter = (qs ?? []).map((q) => q.id);
    if (qidsFilter.length === 0) {
      return {
        total_findings: 0,
        questions_with_findings: 0,
        blocking: 0,
        warning: 0,
        notice: 0,
        unique_codes: 0,
      };
    }
  }

  let q = supabase
    .from("question_findings")
    .select("question_id, severity, code")
    .is("resolved_at", null);
  if (qidsFilter) q = q.in("question_id", qidsFilter);

  const { data, error } = await q;
  if (error) throw error;
  const rows = data ?? [];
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
  const supabase = createAdminClient();
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();

  // When scoped to a single source_pdf, we first need to know which
  // question_ids belong to that PDF; the findings table doesn't carry
  // source_pdf directly (it's on quiz_questions).
  let qidsFilter: string[] | null = null;
  if (opts.sourcePdf) {
    const { data: qs, error: qErr } = await supabase
      .from("quiz_questions")
      .select("id")
      .eq("source_pdf", opts.sourcePdf);
    if (qErr) throw qErr;
    qidsFilter = (qs ?? []).map((q) => q.id);
    // If no questions match the source_pdf, return an empty snapshot
    // — saves two roundtrips that would return nothing anyway.
    if (qidsFilter.length === 0) {
      return {
        hours,
        new_findings: 0,
        new_blocking: 0,
        new_warning: 0,
        new_notice: 0,
        resolved_findings: 0,
        net_change: 0,
      };
    }
  }

  // Two parallel queries — much cheaper than fetching every finding
  // and filtering in app code.
  let createdQ = supabase.from("question_findings").select("severity").gte("created_at", since);
  let resolvedQ = supabase.from("question_findings").select("id").gte("resolved_at", since);
  if (qidsFilter) {
    createdQ = createdQ.in("question_id", qidsFilter);
    resolvedQ = resolvedQ.in("question_id", qidsFilter);
  }
  const [createdRes, resolvedRes] = await Promise.all([createdQ, resolvedQ]);
  if (createdRes.error) throw createdRes.error;
  if (resolvedRes.error) throw resolvedRes.error;

  let blocking = 0,
    warning = 0,
    notice = 0;
  for (const f of createdRes.data ?? []) {
    if (f.severity === "BLOCKING") blocking++;
    else if (f.severity === "WARNING") warning++;
    else notice++;
  }
  const newTotal = (createdRes.data ?? []).length;
  const resolvedTotal = (resolvedRes.data ?? []).length;
  return {
    hours,
    new_findings: newTotal,
    new_blocking: blocking,
    new_warning: warning,
    new_notice: notice,
    resolved_findings: resolvedTotal,
    net_change: newTotal - resolvedTotal,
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
    .select("*, answer_choices(*)")
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw error;
  if (!q) return null;
  const findings = await selectFindingsForQuestion(questionId);
  return { question: q as QuizQuestionWithChoices, findings };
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

  // 2. The file and domain of each question with an open finding, a few ids at a time (they travel in
  //    the address), and how many questions there are in all, counted without reading them.
  const qids = [...new Set(allFindings.filter((f) => !f.resolved_at).map((f) => f.question_id))];
  const chunks: string[][] = [];
  for (let i = 0; i < qids.length; i += 200) chunks.push(qids.slice(i, i + 200));
  const [read, counted] = await Promise.all([
    Promise.all(
      chunks.map((ids) =>
        supabase.from("quiz_questions").select("id, source_pdf, domain").in("id", ids)
      )
    ),
    supabase.from("quiz_questions").select("id", { count: "exact", head: true }),
  ]);
  const failed = counted.error ?? read.find((r) => r.error)?.error;
  if (failed) throw failed;
  const qById = new Map(
    read
      .flatMap((r) => r.data ?? [])
      .map((q) => [q.id, { source_pdf: q.source_pdf, domain: q.domain }])
  );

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
  const supabase = createAdminClient();
  const [pdfs, cats] = await Promise.all([
    supabase
      .from("question_findings")
      .select("question_id")
      .is("resolved_at", null)
      .then(async ({ data }) => {
        if (!data?.length) return [];
        const ids = [...new Set(data.map((d) => d.question_id))];
        const { data: qs } = await supabase
          .from("quiz_questions")
          .select("source_pdf")
          .in("id", ids)
          .not("source_pdf", "is", null);
        return [...new Set((qs ?? []).map((q) => q.source_pdf as string))].sort();
      }),
    supabase
      .from("question_findings")
      .select("category")
      .is("resolved_at", null)
      .then(({ data }) => [...new Set((data ?? []).map((d) => d.category))].sort()),
  ]);
  return { source_pdfs: pdfs, categories: cats };
}
