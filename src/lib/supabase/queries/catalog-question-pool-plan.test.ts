import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogSkillId } from "../../../../tests/fixtures/approved-catalog";

// The one shared practice read: a core plan's read (practiceSet) is capped at level 6 here, whatever
// the caller passes. Asking it for level 7 alone returns nothing before the database is touched.
const db = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: db }));
import { fetchCatalogQuestionPool } from "./catalog-question-pool";

/** A stand-in for the Supabase client that records the one read's arguments. */
function fakeDb(calls: Record<string, unknown>[]) {
  return {
    rpc: (name: string, args: Record<string, unknown>) => {
      if (name === "catalog_pool_rows") calls.push(args);
      return Promise.resolve({ data: [], error: null });
    },
  };
}

beforeEach(() => {
  db.mockReset();
});

describe("fetchCatalogQuestionPool on a core plan", () => {
  it("caps the read at level 6 and keeps it to the Practice set when a caller asks for 7", async () => {
    const calls: Record<string, unknown>[] = [];
    db.mockImplementation(() => fakeDb(calls));
    const scope = { skillId: catalogSkillId, minimumDifficulty: 1, maximumDifficulty: 7 };
    await fetchCatalogQuestionPool(scope, "practice", { practiceSet: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ p_max: 6, p_practice_set: true });
  });

  it("reads up to level 7 for a Pro-level plan", async () => {
    const calls: Record<string, unknown>[] = [];
    db.mockImplementation(() => fakeDb(calls));
    const scope = { skillId: catalogSkillId, minimumDifficulty: 1, maximumDifficulty: 7 };
    await fetchCatalogQuestionPool(scope, "practice", { practiceSet: false });
    expect(calls[0]).toMatchObject({ p_max: 7, p_practice_set: false });
  });

  it("serves no level 7 question to a core plan read", async () => {
    db.mockImplementation(() => {
      throw new Error("the database must not be read");
    });
    const scope = { skillId: catalogSkillId, minimumDifficulty: 7, maximumDifficulty: 7 };
    expect(await fetchCatalogQuestionPool(scope, "practice", { practiceSet: true })).toEqual([]);
    expect(db).not.toHaveBeenCalled();
  });
});
