import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  me: null as Record<string, unknown> | null,
  rows: {} as Record<string, unknown[]>,
  used: false,
  fail: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/parent/account", () => ({ studentInUse: async () => m.used }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const said = () => ({
        data: table === "users" ? m.me : (m.rows[table] ?? []),
        error: m.fail ? new Error("made up") : null,
      });
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => said(),
        then: (ok: (v: unknown) => unknown) => Promise.resolve(said()).then(ok),
      };
      return q;
    },
  }),
}));
import { unknownBuyer } from "./who-for";

const NEW = { id: "u1", role: "student", student_settings: null };
beforeEach(() => Object.assign(m, { me: { ...NEW }, rows: {}, used: false, fail: false }));

it("asks a new account that never said whose it is", async () => {
  expect(await unknownBuyer("user_1")).toBe(true);
  m.me = null;
  expect(await unknownBuyer("user_1")).toBe(true);
});

it("asks nobody who is known already", async () => {
  for (const more of [
    { role: "parent" },
    { sat_test_date: "2027-05-01" },
    { onboarding_completed_at: "2027-01-01" },
    { student_settings: { welcomed_at: "2027-01-01" } },
  ]) {
    m.me = { ...NEW, ...more };
    expect(await unknownBuyer("user_1"), JSON.stringify(more)).toBe(false);
  }
  m.me = { ...NEW };
  m.rows = { parent_student_links: [{}] };
  expect(await unknownBuyer("user_1")).toBe(false);
  m.rows = {};
  m.used = true;
  expect(await unknownBuyer("user_1")).toBe(false);
});

it("a failed read never stands in the way of a payment", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.fail = true;
  expect(await unknownBuyer("user_1")).toBe(false);
});
