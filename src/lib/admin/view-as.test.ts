// What the admin's bar calls the person he views the site as. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => ({ value: k === "kp-as-role" ? "tutor" : "u1" }),
  }),
}));
vi.mock("@/lib/supabase/queries/admin", () => ({
  IMPERSONATE_COOKIE: "kp-as-role",
  IMPERSONATE_USER_COOKIE: "kp-as-user",
}));
vi.mock("@/lib/auth/real-admin", () => ({ viewAsFor: async (v: unknown) => v }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(m.tables).client };
});

import { readViewAs } from "./view-as";

beforeEach(() => {
  m.tables = {
    users: [{ id: "u1", first_name: "Ann", last_name: "Reyes", email: "a@example.invalid" }],
    schools: [{ id: "s", closed_at: null }],
    school_members: [{ school_id: "s", user_id: "u1", role: "admin", created_at: "2026-01-01" }],
  };
});

it("says what someone is at their school, not the account they signed up with", async () => {
  expect(await readViewAs()).toEqual({ role: "School administrator", userName: "Ann Reyes" });
});

it("says the account's role for anyone else, and once the school is closed", async () => {
  m.tables.schools[0].closed_at = "2026-12-01";
  expect((await readViewAs())?.role).toBe("tutor");
  m.tables.school_members = [];
  expect((await readViewAs())?.role).toBe("tutor");
});
