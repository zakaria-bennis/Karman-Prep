import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  approvedCatalogEvidence,
  catalogSkillId,
} from "../../../../tests/fixtures/approved-catalog";

// The one shared practice read: a core plan's read (practiceSet) is capped at level 6 here, whatever
// the caller passes. Asking it for level 7 alone returns nothing before the database is touched.
const db = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: db }));
import { fetchCatalogQuestionPool } from "./catalog-question-pool";

/** A chainable stand-in for the Supabase client that records every filter on quiz_questions. */
function fakeDb(filters: [string, unknown[]][]) {
  const chain = (table: string): unknown =>
    new Proxy(
      {},
      {
        get(_t, name: string) {
          if (name === "then") {
            const data =
              table === "answer_key_entries"
                ? [
                    {
                      id: "k1",
                      question_id: "question-1",
                      raw_model_response: approvedCatalogEvidence(),
                    },
                  ]
                : [];
            return (resolve: (v: unknown) => void) => resolve({ data, error: null });
          }
          return (...args: unknown[]) => {
            if (table === "quiz_questions") filters.push([name, args]);
            return chain(table);
          };
        },
      }
    );
  return { from: (table: string) => chain(table) };
}

beforeEach(() => {
  db.mockReset();
});

describe("fetchCatalogQuestionPool on a core plan", () => {
  it("caps the read at level 6 and keeps it to the Practice set when a caller asks for 7", async () => {
    const filters: [string, unknown[]][] = [];
    db.mockImplementation(() => fakeDb(filters));
    const scope = { skillId: catalogSkillId, minimumDifficulty: 1, maximumDifficulty: 7 };
    await fetchCatalogQuestionPool(scope, "practice", { practiceSet: true });
    expect(filters).toContainEqual(["lte", ["difficulty_level", 6]]);
    expect(filters).toContainEqual(["filter", ["practice_plan", "eq", true]]);
    expect(filters).toContainEqual(["filter", ["pool", "eq", "practice"]]);
    // the gate: never an ungraded generated question (src/lib/generator/gate.ts)
    expect(filters).toContainEqual(["eq", ["servable", true]]);
  });

  it("reads up to level 7 for a Pro-level plan", async () => {
    const filters: [string, unknown[]][] = [];
    db.mockImplementation(() => fakeDb(filters));
    const scope = { skillId: catalogSkillId, minimumDifficulty: 1, maximumDifficulty: 7 };
    await fetchCatalogQuestionPool(scope, "practice", { practiceSet: false });
    expect(filters).toContainEqual(["lte", ["difficulty_level", 7]]);
    expect(filters.some(([, args]) => args[0] === "practice_plan")).toBe(false);
    expect(filters).toContainEqual(["eq", ["servable", true]]);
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
