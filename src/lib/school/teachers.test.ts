// The Teachers page lists only invites that can still be taken up: not accepted, not revoked and not
// expired (school invites expire after 14 days, review finding S6).
import { describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({
  filters: [] as Array<[string, string, unknown]>,
  answer: { data: [] as unknown[] | null, error: null as { message: string } | null },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      for (const k of ["eq", "is", "gt"])
        chain[k] = (col: string, v: unknown) => (seen.filters.push([k, col, v]), chain);
      chain.order = async () => seen.answer;
      chain.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null });
      return chain;
    },
  }),
}));

import { loadInvites, loadMembers, toPickFrom } from "./teachers";

describe("loadInvites", () => {
  it("leaves out expired invites", async () => {
    await loadInvites("school-1");
    const gt = seen.filters.find(([k, col]) => k === "gt" && col === "expires_at");
    expect(gt).toBeDefined();
    expect(Math.abs(Date.parse(String(gt![2])) - Date.now())).toBeLessThan(5_000);
  });
});

describe("a failed read of invites", () => {
  it("is null, never an empty list the page would show as no invites", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    seen.answer = { data: null, error: { message: "down" } };
    expect(await loadInvites("school-1")).toBeNull();
    seen.answer = { data: [], error: null };
    expect(await loadInvites("school-1")).toEqual([]);
  });
});

describe("the school's people", () => {
  it("are in order of their names, whoever came or changed last", async () => {
    const row = (id: string, first_name: string) => ({
      user_id: id,
      role: "teacher",
      created_at: "2026-09-01",
      user: { first_name, last_name: "Ode", email: `${id}@b.org` },
    });
    seen.answer = { data: [row("1", "Zoe"), row("2", "Ana"), row("3", "Ben")], error: null };
    const names = (await loadMembers("school-1")).map((m) => m.name);
    expect(names).toEqual(["Ana Ode", "Ben Ode", "Zoe Ode"]);
  });
  it("carry their email in a list to pick from when two share a name", () => {
    const one = (userId: string, name: string) => ({ userId, name, email: `${userId}@b.org` });
    expect(toPickFrom([one("1", "Ana Ode"), one("2", "Ana Ode"), one("3", "Ben Ode")])).toEqual([
      { userId: "1", name: "Ana Ode (1@b.org)", email: "1@b.org" },
      { userId: "2", name: "Ana Ode (2@b.org)", email: "2@b.org" },
      { userId: "3", name: "Ben Ode" },
    ]);
  });
});
