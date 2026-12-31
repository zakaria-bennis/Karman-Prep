// actionCorrectReport answers a refused starting report with the route's own sentence (review of PR 544).
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ result: { ok: false, refused: true } as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => ({ adminOrNull: vi.fn() }));
vi.mock("./store", () => ({
  ownerOfReport: async () => ({ ok: true, owner: { afterOnly: true } }),
  correctReport: async () => m.result,
  reportsFor: vi.fn(),
  reviewReport: vi.fn(),
}));

import { actionCorrectReport } from "./actions";

const input = {
  id: "00000000-0000-4000-8000-0000000000b1",
  total: 1000,
  readingWriting: 500,
  math: 500,
  testDate: "2026-08-23",
};

describe("actionCorrectReport in the claim window", () => {
  it("says the existing sentence for a starting report", async () => {
    expect(await actionCorrectReport(input)).toEqual({
      ok: false,
      error: "Score reports are for Cohort, Private and Pro students.",
    });
  });

  it("asks for the student, for a last report only they may change", async () => {
    m.result = { ok: false, student: true };
    expect(await actionCorrectReport(input)).toEqual({
      ok: false,
      error: "Sign in as the student and change it in Settings.",
    });
  });

  it("keeps its own words for a save that failed", async () => {
    m.result = { ok: false };
    expect(await actionCorrectReport(input)).toEqual({
      ok: false,
      error: "That didn't save. Try again in a moment.",
    });
  });
});
