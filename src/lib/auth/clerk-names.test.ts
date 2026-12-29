// A name typed in the sign-in account's own window reaches our record only when it is a name. In-memory
// database, made-up ids.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  clerk: {} as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUser: async () => t.clerk } }),
  currentUser: async () => t.clerk,
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
import { syncClerkUser } from "./clerk-sync";
import { ensureUserRow } from "./ensure-user";

const named = (firstName: string | null, lastName: string | null) => {
  t.clerk = { id: "c1", firstName, lastName, emailAddresses: [], imageUrl: "" };
};
beforeEach(() => {
  t.tables = {
    users: [{ id: "u1", clerk_id: "c1", first_name: "Maya", last_name: "Doe", erased_at: null }],
  };
});

it("takes a new real name", async () => {
  named("Phuc", "Dick");
  await syncClerkUser("c1");
  expect(t.tables.users[0]).toMatchObject({ first_name: "Phuc", last_name: "Dick" });
});

it("keeps the name we have when the new one is refused, and takes the half that is fine", async () => {
  named("Shit", "Lopez");
  await syncClerkUser("c1");
  expect(t.tables.users[0]).toMatchObject({ first_name: "Maya", last_name: "Lopez" });
});

it("starts a new account with no name rather than a refused one", async () => {
  t.tables.users = [];
  named("Fuck", "Lopez");
  await ensureUserRow("c1");
  expect(t.tables.users[0]).toMatchObject({ first_name: null, last_name: "Lopez" });
});
