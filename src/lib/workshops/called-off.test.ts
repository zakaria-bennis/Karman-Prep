import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  event: {} as Record<string, unknown>,
  saved: [] as { user_id: string }[],
  claimed: new Set<string>(),
  send: vi.fn(async (_to: string, _mail: { subject: string }) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://x.test" }));
vi.mock("@/lib/mail/send", () => ({ sendMail: t.send }));
vi.mock("@/lib/billing/alerts", () => ({
  claimOnce: async (key: string) => !t.claimed.has(key) && !!t.claimed.add(key),
  releaseClaim: async (key: string) => void t.claimed.delete(key),
}));
vi.mock("@/lib/admin/portal/db", () => ({
  adb: () => ({
    from: (table: string) => {
      let next = false;
      let list = false;
      let ids: string[] = [];
      let [from, to] = [0, 999];
      const data = () =>
        table === "live_events"
          ? list
            ? [{ id: "e1" }]
            : next
              ? { starts_at: "2027-01-17T21:00:00Z" }
              : t.event
          : table === "users"
            ? ids.map((id) => ({ id, email: id === "c" ? null : `${id}@example.com` }))
            : t.saved.slice(from, to + 1);
      const q = {
        then: (ok: (v: unknown) => unknown) => ok({ data: data(), error: null }),
        is: () => ((next = true), q),
        not: () => ((list = true), q),
        in: (_: string, of: string[]) => ((ids = of), q),
        range: (a: number, b: number) => (([from, to] = [a, b]), q),
      } as Record<string, unknown>;
      for (const step of ["select", "eq", "neq", "gt", "order", "limit", "maybeSingle"])
        q[step] = () => q;
      return q;
    },
  }),
}));
import { tellAllCalledOff, tellCalledOff } from "./called-off";

beforeEach(() => {
  t.send.mockClear();
  t.claimed.clear();
  t.saved = ["a", "b", "c"].map((user_id) => ({ user_id }));
  t.event = { title: "Hard math", starts_at: "2027-01-10T21:00:00Z", cancelled_at: "2027-01-08" };
});

it("tells each student who saved a spot once, with the next date", async () => {
  expect(await tellCalledOff("e1")).toBe(2);
  expect(await tellCalledOff("e1")).toBe(0);
  expect(t.send.mock.calls.map(([to]) => to)).toEqual(["a@example.com", "b@example.com"]);
  expect(t.send.mock.calls[0][1]).toMatchObject({
    subject: "Hard math is called off",
    peek: "The next one is Sunday, January 17.",
  });
});

it("tells everyone when more saved a spot than one read of the database gives", async () => {
  t.saved = Array.from({ length: 1001 }, (_, i) => ({ user_id: `u${i}` }));
  expect(await tellCalledOff("e1")).toBe(1001);
});

it("tries a refused email again, and only that one", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  t.send.mockRejectedValueOnce(new Error("refused"));
  expect(await tellCalledOff("e1")).toBe(1);
  t.send.mockClear();
  expect(await tellAllCalledOff()).toBe(1); // the hourly job
  expect(await tellAllCalledOff()).toBe(0);
  expect(t.send.mock.calls.map(([to]) => to)).toEqual(["a@example.com"]);
});

it("tells nobody when it was put back meanwhile", async () => {
  t.event.cancelled_at = null;
  expect(await tellCalledOff("e1")).toBe(0);
  expect(t.send).not.toHaveBeenCalled();
});
