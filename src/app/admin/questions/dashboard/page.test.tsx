// @vitest-environment jsdom
// No problem written down can mean nothing was ever looked at: then the page does not call the bank clean.
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const totals = vi.hoisted(() => ({ now: {} as Record<string, number> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => undefined }));
vi.mock("@/lib/supabase/queries/quiz/findings", () => ({
  selectQualityDashboardData: async () => ({
    totals: totals.now,
    top_codes: [],
    by_source: [],
    by_source_pdf: [],
    by_domain: [],
  }),
}));
import QualityDashboardPage from "./page";

afterEach(cleanup);
const page = async (total: number) => {
  totals.now = {
    total_findings: total,
    open: 0,
    resolved: total,
    blocking_open: 0,
    warning_open: 0,
    notice_open: 0,
    questions_affected: 0,
    questions_clean: 42558,
    unique_codes: total ? 1 : 0,
  };
  return render(await QualityDashboardPage()).container.textContent;
};

it("says that nothing was checked, and counts nothing as right", async () => {
  const words = await page(0);
  expect(words).toContain("Nothing has been checked yet");
  expect(words).not.toMatch(/100%|42,558|clean|No open/);
});

it("says that all is fixed once problems were found and fixed", async () => {
  const words = await page(3);
  expect(words).toContain("Every problem found so far is fixed.");
  expect(words).toContain("42,558 with none found (100%)");
});
