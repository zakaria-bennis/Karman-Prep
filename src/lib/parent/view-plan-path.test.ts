import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The whole way from a Cohort purchase to the parent's menu flags, with only the database faked (an
 * in-memory one): the real plan source and rules (getPlan), the real student context, the real portal
 * loader and the real parent view. It catches a step in between dropping the SAT-aware plan.
 * Invented people and ids.
 */
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({
    users: [
      {
        id: "00000000-0000-4000-8000-0000000000a1",
        clerk_id: "user_invented_kid",
        first_name: "Invented",
        last_name: "Kid",
        role: "student",
        sat_test_date: "2026-12-05",
      },
    ],
    plan_grants: [
      {
        id: "00000000-0000-4000-8000-0000000000b1",
        user_id: "user_invented_kid",
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_test_invented",
        sponsor_user_id: null,
        starts_at: "2026-10-01T00:00:00Z",
        expires_at: null,
        revoked_at: null,
        created_at: "2026-10-01T00:00:00Z",
      },
    ],
  }).client;
  return { createAdminClient: () => db, createClient: async () => db };
});
vi.mock("@/lib/school/db", async () => {
  const { createAdminClient } = await import("@/lib/supabase/server");
  return { untypedAdmin: () => createAdminClient() };
});
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohortCached: vi.fn(async () => false) }));
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: vi.fn(),
  mayCreateTestCustomer: vi.fn(),
}));

import { loadParentView } from "./view-server";
import type { ParentContext } from "./server";

const ctx: ParentContext = {
  viewer: { userId: "parent", clerkId: "user_invented_parent", firstName: "Invented", email: null },
  isAdmin: false,
  viewingAs: false,
  children: [
    {
      id: "00000000-0000-4000-8000-0000000000a1",
      clerkId: "user_invented_kid",
      firstName: "Invented",
      name: "Invented Kid",
    },
  ],
};

async function flagsAt(iso: string) {
  vi.setSystemTime(new Date(iso));
  const view = await loadParentView(ctx, ctx.children[0]!, {}, new Date(iso));
  return {
    planId: view.child?.planId,
    guaranteed: view.child?.guaranteed,
    private: view.child?.private,
  };
}

describe("a Cohort purchase, from the grant to the parent's flags", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // reads the memory database has no table for are logged by design; keep the output quiet
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("is the guaranteed Cohort before noon UTC the day after the SAT", async () => {
    expect(await flagsAt("2026-12-06T11:59:00Z")).toEqual({
      planId: "cohort",
      guaranteed: true,
      private: false,
    });
  });

  it("is Free after it", async () => {
    expect(await flagsAt("2026-12-06T12:01:00Z")).toEqual({
      planId: "free",
      guaranteed: false,
      private: false,
    });
  });
});
