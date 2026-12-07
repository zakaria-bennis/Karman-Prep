import { describe, expect, it, vi } from "vitest";

/**
 * A whole-skill load (the diagnostic, a practice set) never comes back partial: a skill whose read
 * fails twice fails the load, so no set is built and saved from part of its questions (review of
 * PR 414). Invented rows only.
 */
const m = vi.hoisted(() => ({ failing: "", calls: new Map<string, number>() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  withPracticeSources: async <T>(rows: T[]) => rows,
  fetchCatalogQuestionPoolsByIds: async () => new Map(),
  fetchCatalogQuestionPoolWithEvidence: async (input: { skillId: string }) => {
    m.calls.set(input.skillId, (m.calls.get(input.skillId) ?? 0) + 1);
    if (input.skillId === m.failing) throw new Error("Questions could not be read in time");
    return { questions: [], evidence: new Map() };
  },
}));
vi.mock("@/lib/catalog-practice/supabase-store", () => ({
  loadCatalogQuestionEvidence: async () => new Map(),
}));

import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
const { loadAdmittedBank } = await import("./bank");

describe("loadAdmittedBank on a failed skill read", () => {
  it("fails the whole load after one retry, never a partial bank", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ids = CATALOG_SKILLS.slice(0, 4).map((s) => s.id);
    m.failing = ids[2];
    await expect(loadAdmittedBank(ids, 7)).rejects.toThrow("could not be read in time");
    expect(m.calls.get(ids[2])).toBe(2);
  });

  it("loads every skill when every read answers", async () => {
    m.failing = "";
    const ids = CATALOG_SKILLS.slice(0, 4).map((s) => s.id);
    await expect(loadAdmittedBank(ids, 7)).resolves.toMatchObject({ items: [] });
  });
});
