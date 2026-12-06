// The portal's reads bank a student's unpaid run coins only on the student's own load: an admin
// viewing as the student, a parent and a summary write nothing (coin follow-ups, 2026-12-05).
// Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const pay = vi.hoisted(() => vi.fn(async () => 0));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({}).client;
  return { createAdminClient: () => db };
});
vi.mock("@/lib/play/server/unpaid-coins", () => ({ payUnpaidRunCoins: pay }));

import { startPortalReads } from "./load";

beforeEach(() => pay.mockClear());

describe("unpaid run coins on a portal load", () => {
  it("are banked on the student's own load, before the balance is read", async () => {
    await startPortalReads("user_invented_student", Date.now(), true).rewards;
    expect(pay).toHaveBeenCalledWith("user_invented_student");
  });

  it("are left alone when the load is not the student's own (an admin viewing as them)", async () => {
    await startPortalReads("user_invented_student", Date.now(), false).rewards;
    await startPortalReads("user_invented_student").rewards;
    expect(pay).not.toHaveBeenCalled();
  });
});
