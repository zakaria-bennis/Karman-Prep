// A parent who pays for a student they are no longer connected to still finds the plan (2027-01-01: the card went on
// being charged and no screen showed it), and nobody finds a plan they don't pay for.
import { expect, it, vi } from "vitest";
import type { UntypedAdmin } from "@/lib/school/db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
import { stillPaying } from "./still-paying";

const plan = (id: string, user_id: string, stripe_customer_id: string, more = {}) => ({
  ...{ id, user_id, stripe_customer_id, plan_id: "pro", status: "active" },
  ...{ current_period_end: "2027-04-01T00:00:00Z", cancel_at: null, cancel_at_period_end: false },
  ...more,
});
const ROWS: Record<string, Record<string, unknown>[]> = {
  subscriptions: [
    plan("gone", "kid1", "cus_me"),
    plan("linked", "kid2", "cus_me"),
    plan("ending", "kid3", "cus_me", { cancel_at_period_end: true }),
    plan("over", "kid4", "cus_me", { status: "canceled" }),
    plan("other", "kid1", "cus_other"),
    plan("mine", "me", "cus_me"),
  ],
  users: [{ clerk_id: "kid1", first_name: "Milo" }],
};
const db = (error: unknown = null) =>
  ({
    from: (table: string) => {
      let rows = ROWS[table];
      const q = {
        select: () => q,
        in: (col: string, of: string[]) => {
          rows = rows.filter((r) => of.includes(r[col] as string));
          return q;
        },
        then: (done: (v: unknown) => unknown) => done({ data: error ? null : rows, error }),
      };
      return q;
    },
  }) as unknown as UntypedAdmin;
const me = { clerkId: "me", email: "me@karman.local" };

it("lists the running plans they pay for, of students not connected to them", async () => {
  const list = await stillPaying(me, ["kid2"], db(), async () => ["cus_me"]);
  expect(list.map((p) => [p.id, p.studentFirstName, p.ends])).toEqual([
    ["gone", "Milo", false],
    ["ending", null, true],
  ]);
});

it("is empty for an account Stripe has never charged", async () => {
  expect(await stillPaying(me, [], db(), async () => [])).toEqual([]);
});

it("never reads a failure as nothing to pay", async () => {
  await expect(
    stillPaying(me, [], db(new Error("down")), async () => ["cus_me"])
  ).rejects.toThrow();
});
