// @vitest-environment jsdom
// How much of the findings table draws again when one row is ticked (launch checklist, "Unnecessary
// React re-renders removed on the heavy screens", 2026-12-10). The list holds every question with a
// finding, hundreds at a time: before, one tick drew every row again; now only the row that changed.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import type { InspectorRow } from "@/lib/supabase/queries/quiz/findings";

const pills = vi.hoisted(() => ({ drawn: 0 }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
const flag = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/inspector-actions", () => ({
  actionBulkAcceptQuestions: vi.fn(),
  actionBulkFlagQuestions: flag,
  actionBulkResolveFindings: vi.fn(),
}));
vi.mock("@/components/admin/workbench", () => ({
  WbPill: ({ children }: { children: ReactNode }) => {
    pills.drawn++;
    return <span>{children}</span>;
  },
}));

import InspectorClient from "./InspectorClient";

const ROWS = 300;
const rows: InspectorRow[] = Array.from({ length: ROWS }, (_, i) => ({
  question_id: `q${i}`,
  source_pdf: "practice-1.pdf",
  source_page: i,
  domain: "algebra",
  concept_slug: "linear-equations",
  import_status: "draft",
  is_live: false,
  question_text: `Question ${i}`,
  blocking_count: 0,
  warning_count: 1,
  notice_count: 0,
  total_count: 1,
  worst_severity: "WARNING",
  latest_category: null,
}));

afterEach(cleanup);

describe("the findings table", () => {
  it("ticking a row draws that row again, not the whole list", () => {
    render(
      <InspectorClient
        rows={rows}
        summary={{
          total_findings: ROWS,
          questions_with_findings: ROWS,
          blocking: 0,
          warning: ROWS,
          notice: 0,
          unique_codes: 1,
        }}
        filterOptions={{ source_pdfs: [], categories: [] }}
        activeFilters={{}}
      />
    );
    const perRow = pills.drawn / ROWS;
    pills.drawn = 0;
    for (const i of [3, 4, 5]) {
      act(() => void fireEvent.click(screen.getByRole("checkbox", { name: `Select row q${i}` })));
    }
    const rowsDrawn = pills.drawn / perRow;
    console.info(`3 ticks in ${ROWS} rows: ${rowsDrawn} rows drawn again`);
    expect(screen.getByText("3 selected")).toBeTruthy();
    expect(rowsDrawn).toBe(3);
  });
});

it("says which questions stayed live when several are held back", async () => {
  flag.mockResolvedValue({ held: ["q3"], say: "1 held back. 1 stays: it is in a practice exam." });
  render(
    <InspectorClient
      rows={rows.slice(0, 5)}
      summary={{
        total_findings: 5,
        questions_with_findings: 5,
        blocking: 0,
        warning: 5,
        notice: 0,
        unique_codes: 1,
      }}
      filterOptions={{ source_pdfs: [], categories: [] }}
      activeFilters={{}}
    />
  );
  for (const i of [3, 4])
    fireEvent.click(screen.getByRole("checkbox", { name: `Select row q${i}` }));
  fireEvent.click(screen.getByRole("button", { name: /hold back|flag/i }));
  await sayYes("Hold back 2 questions?", "Hold back");
  expect(await screen.findByText(/1 stays: it is in a practice exam/)).toBeTruthy();
});
