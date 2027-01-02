// @vitest-environment node
// The admin question lists against a stand-in for the database that, like the real one, hands back 1,000 rows
// at most and filters, sorts and counts. Every row is made up.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readList } from "@/lib/admin/question-list";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const KIND = "figure_geometry_data->>kind";
const kindOf = (r: Row) => (r.figure_geometry_data as { kind?: string } | null)?.kind;
const db = vi.hoisted(() => ({ tables: {} as Record<string, unknown[]>, read: 0 }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let rows = [...((db.tables[table] ?? []) as Row[])];
      const sorts: [string, boolean][] = [];
      let head = false;
      let slice: [number, number] = [0, Infinity];
      const keep = (f: (r: Row) => boolean) => ((rows = rows.filter(f)), q);
      const q = {
        select: (_: string, o?: { head?: boolean }) => ((head = !!o?.head), q),
        eq: (c: string, v: unknown) => keep((r) => (c === KIND ? kindOf(r) === v : r[c] === v)),
        filter: (c: string, _: string, v: unknown) => keep((r) => r[c] === v),
        neq: (c: string, v: unknown) => keep((r) => (r[c] ?? null) !== null && r[c] !== v),
        is: (c: string, v: unknown) => keep((r) => (r[c] ?? null) === v),
        not: (c: string) => keep((r) => (r[c] ?? null) !== null),
        gte: (c: string, v: string) => keep((r) => String(r[c] ?? "") >= v),
        ilike: (c: string, v: string) => keep((r) => String(r[c]).includes(v.slice(1, -1))),
        gt: (c: string, v: string) => keep((r) => String(r[c]) > v),
        in: (c: string, v: unknown[]) => keep((r) => v.includes(r[c])),
        or: (filters: string) =>
          keep((r) =>
            filters.startsWith(KIND) ? kindOf(r) !== "3d_shape" : (r.import_status ?? "ok") === "ok"
          ),
        order: (c: string, o?: { ascending?: boolean }) => (
          sorts.push([c, o?.ascending ?? true]),
          q
        ),
        limit: (n: number) => ((slice = [0, n]), q),
        range: (a: number, b: number) => ((slice = [a, b + 1]), q),
        then: (done: (r: unknown) => unknown) => {
          rows.sort((a, b) => {
            for (const [c, up] of sorts) {
              const [x, y] = [String(a[c] ?? "~"), String(b[c] ?? "~")];
              if (x !== y) return (x < y ? -1 : 1) * (up ? 1 : -1);
            }
            return 0;
          });
          const data = head ? null : rows.slice(...slice).slice(0, 1000);
          db.read += data?.length ?? 0;
          return Promise.resolve(done({ data, count: rows.length, error: null }));
        },
      };
      return q;
    },
  }),
}));

import { selectQuestionPage } from "./question-pages";
import { countNeedingReview, selectBankQuestions, selectQuestionsNeedingReview } from "./review";
import { countChartReviews, selectChartReviewPage } from "./charts";
import { countGeometryReviews, selectGeometryPage } from "./geometry";
import { fetchSourcePdfList } from "./source-pdfs";
import {
  selectInspectorFilterOptions,
  selectInspectorSummary,
  selectInspectorWorklist,
  selectQualityDashboardData,
  selectRecentActivity,
} from "./findings";

const pad = (n: number) => String(n).padStart(5, "0");
beforeEach(() => {
  db.read = 0;
  db.tables = {
    quiz_questions: Array.from({ length: 2550 }, (_, n) => ({
      id: pad(n),
      origin: "original",
      pool: "practice",
      subject: n % 2 ? "math" : "reading",
      import_status: n < 1530 ? "needs_review" : n % 2 ? "ok" : null,
      is_live: n >= 1530,
      node_id: null,
      source_pdf: n < 2300 ? "big.pdf" : n < 2500 ? "small.pdf" : null,
      source_page: 1,
      domain: "algebra",
      question_text: `Made up ${pad(n)}`,
      archived_at: n >= 2540 ? "2026-01-01" : null,
      created_at: "2026-01-01",
    })),
    question_findings: Array.from({ length: 1200 }, (_, n) => ({
      id: pad(n),
      question_id: pad(n),
      source: "auditor",
      severity: "WARNING",
      category: "c",
      code: "X",
      resolved_at: null,
      created_at: new Date().toISOString(),
    })),
  };
});

describe("a page of questions", () => {
  it("is a hundred of them, with the true count, and pages never overlap", async () => {
    const one = await selectQuestionPage(readList({}));
    const two = await selectQuestionPage(readList({ page: "2" }));
    expect(one).toMatchObject({ total: 2540, page: 1, pages: 26 });
    expect(one.rows).toHaveLength(100);
    expect(new Set([...one.rows, ...two.rows].map((r) => r.id)).size).toBe(200);
    expect(db.read).toBe(200);
  });

  it("past the end is the last one, and none is an empty first page", async () => {
    expect(await selectQuestionPage(readList({ page: "999" }))).toMatchObject({
      page: 26,
      from: 2500,
    });
    expect(await selectQuestionPage(readList({ source_pdf: "no such" }))).toMatchObject({
      total: 0,
      page: 1,
      rows: [],
    });
  });

  it("asks the filters of the whole bank", async () => {
    const total = async (params: Record<string, string>) =>
      (await selectQuestionPage(readList(params))).total;
    expect(await total({ status: "needs_review" })).toBe(1530);
    expect(await total({ status: "ok" })).toBe(1010);
    expect(await total({ archived_only: "true" })).toBe(10);
    expect(await total({ include_archived: "true" })).toBe(2550);
    expect(await total({ source_pdf: "(unknown)" })).toBe(40);
    expect(await total({ subject: "math", source_pdf: "small.pdf" })).toBe(100);
  });
});

describe("question review", () => {
  it("counts all and reads one page", async () => {
    const flagged = await selectQuestionsNeedingReview({}, 16);
    expect(flagged).toMatchObject({ total: 1530, pages: 16, page: 16 });
    expect(flagged.rows).toHaveLength(30);
    expect((await selectBankQuestions(1)).total).toBe(1010 + 10);
    expect(await countNeedingReview()).toBe(1530);
    expect(db.read).toBe(130);
  });
});

describe("figure review", () => {
  beforeEach(() => {
    db.tables.quiz_questions = Array.from({ length: 2400 }, (_, n) => ({
      id: pad(n),
      source_pdf: "big.pdf",
      source_page: 1,
      figure_kind: n < 1300 ? "image" : "chart",
      figure_chart_data: { confidence: 0.5 },
      figure_geometry_data: n < 1100 ? { kind: "3d_shape" } : n < 2300 ? {} : null,
    }));
  });

  it("counts every chart and reads one page of them", async () => {
    const pending = await selectChartReviewPage("pending", 13);
    expect(pending).toMatchObject({ total: 1300, page: 13, pages: 13 });
    expect(pending.rows).toHaveLength(100);
    expect(pending.rows[99]).toMatchObject({ question_id: pad(1299), is_live: false });
    expect(await countChartReviews("live")).toBe(1100);
    expect((await selectChartReviewPage("live", 1)).rows[0].is_live).toBe(true);
    expect(db.read).toBe(200);
  });

  it("counts every shape by its kind and reads one page of them", async () => {
    expect(await countGeometryReviews()).toBe(2300);
    const solids = await selectGeometryPage("3d", 99);
    expect(solids).toMatchObject({ total: 1100, page: 11, pages: 11 });
    expect(solids.rows).toHaveLength(100);
    const flat = await selectGeometryPage("geometry", 1);
    expect(flat.total).toBe(1200);
    expect(flat.rows[0]).toMatchObject({ question_id: pad(1100), kind: "geometric" });
    expect(db.read).toBe(200);
  });
});

it("the list of files goes past the thousandth row, and counts a big file without reading it all", async () => {
  const files = await fetchSourcePdfList();
  expect(files.map((f) => [f.source_pdf, f.active_count]).sort()).toEqual([
    ["big.pdf", 2300],
    ["small.pdf", 200],
  ]);
  expect(db.read).toBeLessThan(1300);
});

it("the dashboard counts every question and every finding", async () => {
  const data = await selectQualityDashboardData();
  expect(data.totals).toMatchObject({ total_findings: 1200, questions_clean: 1350 });
  expect(data.by_source_pdf[0]).toMatchObject({ open: 1200, total_questions: 2300 });
});

describe("the inspector", () => {
  it("counts every finding, and lists its questions a page at a time", async () => {
    const list = await selectInspectorWorklist({}, 12);
    expect(list).toMatchObject({ total: 1200, page: 12, pages: 12 });
    expect(list.rows).toHaveLength(100);
    expect(list.rows[0].question_text).toBe(`Made up ${list.rows[0].question_id}`);
    const before = await selectInspectorWorklist({}, 11);
    expect(new Set([...list.rows, ...before.rows].map((r) => r.question_id)).size).toBe(200);
    expect(await selectInspectorSummary({ sourcePdf: "big.pdf" })).toMatchObject({
      total_findings: 1200,
      questions_with_findings: 1200,
      warning: 1200,
    });
    expect(await selectRecentActivity(24)).toMatchObject({ new_findings: 1200, net_change: 1200 });
    expect(await selectInspectorFilterOptions()).toEqual({
      source_pdfs: ["big.pdf"],
      categories: ["c"],
    });
  });

  it("keeps to its filters", async () => {
    const total = async (filter: Parameters<typeof selectInspectorWorklist>[0]) =>
      (await selectInspectorWorklist(filter, 1)).total;
    expect(await total({ severity: "BLOCKING" })).toBe(0);
    expect(await total({ source_pdf: "small.pdf" })).toBe(0);
    expect(await total({ q: "up 0119" })).toBe(10);
    expect(await total({ include_resolved: true, domain: "algebra" })).toBe(1200);
  });
});
