// Who hears that a workshop is called off: everyone with a spot, once, however often it runs; a refused
// email is tried again, and nobody else is written to twice. The database is a small stand-in and no
// email is sent. Invented names only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

type Row = Record<string, string | null>;
const t = vi.hoisted(() => ({
  events: [] as Record<string, string | null>[],
  spots: [] as { event_id: string; user: Record<string, string | null> | null }[],
  log: [] as Record<string, string | null>[],
  broken: false,
  send: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing-portal/stripe", () => ({ appUrl: () => "https://karmanprep.com" }));
vi.mock("@/lib/mail/send", () => ({ sendMail: t.send }));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const same = (a: unknown, b: unknown) => a === b;
  const answer = (op: FakeOp): FakeAnswer => {
    if (t.broken) return { error: { message: "down" } };
    const keep = (r: Row) =>
      op.filters.every(([f, column, value]) => {
        if (f === "eq") return same(r[column as string], value);
        if (f === "gt") return String(r[column as string]) > String(value);
        if (f === "in") return (value as unknown[]).includes(r[column as string]);
        return true;
      });
    if (op.table === "live_events") return { data: t.events.filter(keep) };
    if (op.table === "live_event_rsvps")
      return { data: t.spots.filter((s) => keep(s as unknown as Row)) };
    if (op.action === "upsert") {
      const row = op.payload as Row;
      const there = t.log.some((r) =>
        ["user_id", "item", "starts_at"].every((c) => same(r[c], row[c]))
      );
      if (!there) t.log.push({ status: "sending", ...row });
      return { data: there ? [] : [row] };
    }
    const rows = t.log.filter(keep);
    const copy = rows.map((r) => ({ ...r }));
    if (op.action === "update") rows.forEach((r) => Object.assign(r, op.payload));
    return { data: copy };
  };
  return {
    untypedAdmin: () => {
      const { client } = fakeSupabase(answer);
      return {
        from: (table: string) => {
          const c = client.from(table) as Record<string, unknown>;
          c.range = c.returns = () => c;
          return c;
        },
      };
    },
  };
});

import { tellCalledOff } from "./called-off";

const NOW = new Date("2027-01-08T12:00:00Z");
const event = (id: string, title: string, day: string, cancelled_at: string | null) => ({
  id,
  title,
  kind: "workshop",
  starts_at: `${day}T02:00:00Z`,
  ends_at: `${day}T03:00:00Z`,
  cancelled_at,
});
const user = (
  id: string,
  time_zone: string | null,
  email: string | null = `${id}@example.com`
) => ({
  id,
  email,
  time_zone,
});
const run = (eventId?: string) => tellCalledOff({ eventId, now: NOW });
const written = () => t.send.mock.calls.map(([to]) => to);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  t.broken = false;
  t.log = [];
  t.send.mockReset().mockResolvedValue(true);
  t.events = [
    event("past", "Over", "2027-01-04", "2027-01-01T00:00:00Z"),
    event("off", "Commas", "2027-01-11", "2027-01-08T00:00:00Z"),
    event("on", "Quadratics", "2027-01-18", null),
  ];
  t.spots = [
    { event_id: "past", user: user("maya", "America/Chicago") },
    { event_id: "off", user: user("maya", "America/Chicago") },
    { event_id: "off", user: user("leo", "Asia/Tokyo") },
    { event_id: "off", user: user("nomail", null, null) },
    { event_id: "off", user: null },
    { event_id: "on", user: user("sam", null) },
  ];
});

describe("a workshop is called off", () => {
  it("writes once to everyone with a spot in it, and to nobody else", async () => {
    expect(await run("off")).toEqual({ sent: 2, failed: 0 });
    expect(written()).toEqual(["maya@example.com", "leo@example.com"]);
    expect(await run("off")).toEqual({ sent: 0, failed: 0 });
    expect(await run()).toEqual({ sent: 0, failed: 0 }); // the hourly job finds nothing left
    expect(t.log.map((r) => r.status)).toEqual(["sent", "sent"]);
  });

  it("says the day where the reader is, and the next one that is on", async () => {
    await run("off");
    const [maya, leo] = t.send.mock.calls.map(([, mail]) => mail);
    expect(maya.title).toBe("January 10's workshop is called off");
    expect(maya.peek).toBe("The next one is January 17.");
    expect(leo.title).toBe("January 11's workshop is called off");
    t.log = [];
    t.events = t.events.filter((e) => e.id !== "on");
    await run("off");
    expect(t.send.mock.lastCall?.[1].peek).toBe("We'll tell you when there's a new date.");
  });

  it("writes to nobody about one that is on, or already over", async () => {
    expect(await run("on")).toEqual({ sent: 0, failed: 0 });
    expect(await run("past")).toEqual({ sent: 0, failed: 0 });
    expect(t.send).not.toHaveBeenCalled();
  });

  it("tries a refused email again, and only that one", async () => {
    t.send.mockRejectedValueOnce(new Error("refused"));
    expect(await run("off")).toEqual({ sent: 1, failed: 1 });
    t.send.mockClear();
    expect(await run()).toEqual({ sent: 1, failed: 0 });
    expect(written()).toEqual(["maya@example.com"]);
    // the same name both times, so the provider drops a copy it had already taken
    expect(t.send.mock.lastCall?.[2]).toEqual({ once: "called-off:off:maya" });
  });

  it("keeps an email for later while email is off", async () => {
    t.send.mockResolvedValue(false);
    expect(await run("off")).toEqual({ sent: 0, failed: 2 });
    expect(t.log.map((r) => r.status)).toEqual(["failed", "failed"]);
  });

  it("never writes to someone another run is writing to", async () => {
    await Promise.all([run("off"), run()]);
    expect(written().sort()).toEqual(["leo@example.com", "maya@example.com"]);
  });

  it("sends nothing and does not throw when the database is down", async () => {
    t.broken = true;
    expect(await run("off")).toEqual({ sent: 0, failed: 0 });
    expect(t.send).not.toHaveBeenCalled();
  });
});
