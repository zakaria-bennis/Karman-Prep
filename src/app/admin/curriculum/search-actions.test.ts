import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ or: vi.fn() }));

vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "admin_1" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ requireRole: async () => true }));
vi.mock("@/lib/supabase/server", () => {
  const query = {
    select: () => query,
    or: (filter: string) => {
      mocks.or(filter);
      return query;
    },
    order: () => query,
    limit: async () => ({ data: [], error: null }),
  };
  return { createAdminClient: () => ({ from: () => query }) };
});

import { actionSearchBankQuestions } from "./search-actions";

beforeEach(() => mocks.or.mockReset());

describe("actionSearchBankQuestions filter", () => {
  it("cannot add or nest PostgREST conditions", async () => {
    await actionSearchBankQuestions("x,id.not.is.null,and(a.eq.1)");
    const filter = mocks.or.mock.calls[0][0] as string;
    // Exactly the three intended conditions, and no parentheses.
    expect(filter.split(",")).toHaveLength(3);
    expect(filter).not.toMatch(/[()]/);
    expect(filter).toContain("question_text.ilike.%x id.not.is.null and a.eq.1%");
  });

  it("escapes LIKE wildcards and drops PostgREST's * wildcard", async () => {
    await actionSearchBankQuestions("linear_eq*%");
    expect(mocks.or.mock.calls[0][0]).toContain("concept_slug.ilike.%linear\\_eq \\%%");
  });

  it("returns nothing when only filter characters were typed", async () => {
    expect(await actionSearchBankQuestions("(,)")).toEqual([]);
    expect(mocks.or).not.toHaveBeenCalled();
  });
});
