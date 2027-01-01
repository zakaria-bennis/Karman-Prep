// What a decision may change: a no is for someone who has not opened their tutor account yet.
import { beforeEach, expect, it, vi } from "vitest";
import type { FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({ ops: [] as FakeOp[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    untypedAdmin: () => {
      const f = fakeSupabase((op) => (t.ops.push(op), { data: { name: "Dana", email: "d@x.co" } }));
      const from = (table: string) => {
        const c = f.client.from(table) as Record<string, unknown>;
        c.neq = () => c;
        return c;
      };
      return { from };
    },
  };
});
import { decide } from "./store";

beforeEach(() => void (t.ops.length = 0));

it("a no asks that the account is not open yet; the other moves do not", async () => {
  for (const status of ["declined", "accepted", "call", "new"] as const) {
    t.ops.length = 0;
    expect(await decide("a1", status, "admin")).toMatchObject({ name: "Dana" });
    const asks = t.ops[0].filters.some(([k, c]) => k === "is" && c === "account_opened_at");
    expect(asks).toBe(status === "declined");
  }
});
