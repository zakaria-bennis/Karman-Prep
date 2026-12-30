import { beforeEach, describe, expect, it, vi } from "vitest";

/** Today's rows for what someone is owed: each shows while it waits and is gone once it is settled. */
type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, fail: "" }));

vi.mock("server-only", () => ({}));
function table(name: string) {
  const where: ((r: Row) => boolean)[] = [];
  const q: Record<string, unknown> = {};
  for (const k of ["select", "order", "limit", "range"]) q[k] = () => q;
  const keep = (f: (r: Row) => boolean) => (where.push(f), q);
  q.eq = (c: string, v: unknown) => keep((r) => r[c] === v);
  q.neq = (c: string, v: unknown) => keep((r) => r[c] !== v);
  q.in = (c: string, vs: unknown[]) => keep((r) => vs.includes(r[c]));
  q.is = (c: string) => keep((r) => (r[c] ?? null) === null);
  q.not = (c: string) => keep((r) => (r[c] ?? null) !== null);
  q.lte = (c: string, v: string) => keep((r) => String(r[c]) <= v);
  q.gte = (c: string, v: string) => keep((r) => String(r[c]) >= v);
  q.then = (done: (v: unknown) => unknown) =>
    done(
      name === m.fail
        ? { data: null, error: { message: "unread" } }
        : { data: (m.tables[name] ?? []).filter((r) => where.every((w) => w(r))), error: null }
    );
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { noTutor } from "./needs-owed";

const now = Date.parse("2026-12-30T18:00:00Z");
const user = (id: string, first_name: string, role = "student"): Row => ({
  id,
  clerk_id: `clerk_${id}`,
  first_name,
  last_name: "Test",
  email: `${id}@example.invalid`,
  role,
});
beforeEach(() => {
  m.fail = "";
  m.tables = { users: [user("a", "Ann"), user("b", "Ben"), user("t", "Tia", "tutor")] };
});

describe("a family who paid for Private and has no tutor", () => {
  const grant = (id: string, revoked_at: string | null = null) => ({
    user_id: `clerk_${id}`,
    plan_id: "private-10",
    created_at: "2026-12-28T18:00:00Z",
    revoked_at,
  });
  it("shows until a tutor is chosen", async () => {
    m.tables.plan_grants = [grant("a"), grant("b")];
    m.tables.tutor_assignments = [{ tutor_user_id: "t", student_user_id: "b", ended_at: null }];
    expect((await noTutor(now)).map((n) => [n.title, n.detail, n.late])).toEqual([
      ["Ann Test", "Paid for Private 10, no tutor yet", true],
    ]);
  });
  it("shows again when their tutor stops, and not once the plan was taken back", async () => {
    m.tables.plan_grants = [grant("a"), grant("b", "2026-12-29T00:00:00Z")];
    m.tables.tutor_assignments = [
      { tutor_user_id: "t", student_user_id: "a", ended_at: "2026-12-29T00:00:00Z" },
    ];
    expect((await noTutor(now)).map((n) => n.title)).toEqual(["Ann Test"]);
  });
  it("is an error, never an empty list, when it cannot be read", async () => {
    m.tables.plan_grants = [grant("a")];
    m.fail = "tutor_assignments";
    await expect(noTutor(now)).rejects.toThrow("unread");
  });
});
