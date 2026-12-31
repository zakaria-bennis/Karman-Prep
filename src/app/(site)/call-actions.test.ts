import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  book: vi.fn(),
  change: vi.fn(),
  taken: vi.fn(),
  tell: vi.fn(),
  lost: vi.fn(),
  account: vi.fn(),
  room: vi.fn(),
  caller: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/calls/store", () => ({
  bookCall: m.book,
  changeCall: m.change,
  takenTimes: m.taken,
  CALL_KEY: /^[A-Za-z0-9_-]{43}$/,
}));
vi.mock("@/lib/calls/tell", () => ({ tellCall: m.tell, tellLost: m.lost }));
vi.mock("@/lib/integrations/resend/emails", () => ({ addToWaitlist: vi.fn() }));
vi.mock("@/lib/reserve/buyer", () => ({ reservingAccount: m.account }));
vi.mock("@/lib/calls/caller", () => ({ callerOf: m.caller }));
vi.mock("@/lib/security/day-limit", () => ({ connectionRoomToday: m.room }));

import { bookFreeCall, cancelFreeCall, moveFreeCall, takenCallTimes } from "./call-actions";

const KEY = "k".repeat(43);
const AT = Date.parse("2026-12-10T17:15:00-06:00");
const kept = { id: "c1", at: AT };

beforeEach(() => {
  vi.resetAllMocks();
  // the call's time must be one that is offered, counted from today
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-09T18:00:00Z"));
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
  m.book.mockResolvedValue({ call: kept, key: KEY, moved: false });
  m.change.mockResolvedValue(kept);
  m.account.mockResolvedValue(null);
  m.room.mockResolvedValue(true);
  m.caller.mockImplementation(async (id: string) => ({
    userId: `row-${id}`,
    emails: ["x@example.com"],
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** A free-call request as CallForm sends it. */
const call = (over: object = {}) => ({
  email: " Parent@Example.com ",
  name: "Dana",
  phone: "512 555 0142",
  at: AT,
  zone: "America/New_York",
  company: "" as const,
  ...over,
});

describe("booking", () => {
  it("keeps the call, tells both sides and gives the family its link", async () => {
    expect(await bookFreeCall(call())).toEqual({ ok: true, key: KEY });
    expect(m.book).toHaveBeenCalledWith(
      {
        email: "parent@example.com",
        name: "Dana",
        phone: "512 555 0142",
        plan: null,
        zone: "America/New_York",
        by: null,
      },
      AT
    );
    expect(m.tell).toHaveBeenCalledWith(kept, "booked", KEY);
  });

  it("ties it to the account when somebody is signed in", async () => {
    m.account.mockResolvedValue({ clerkId: "c_one", email: "x@example.com" });
    await bookFreeCall(call());
    expect(m.book.mock.calls[0][0].by).toEqual({ userId: "row-c_one", emails: ["x@example.com"] });
  });

  it("says a taken time is taken, and tells nobody", async () => {
    m.book.mockResolvedValue("taken");
    expect(await bookFreeCall(call())).toEqual({ ok: false, error: "taken" });
    expect(m.tell).not.toHaveBeenCalled();
  });

  it("says a family has a call already, and tells nobody", async () => {
    m.book.mockResolvedValue("held");
    expect(await bookFreeCall(call())).toEqual({ ok: false, error: "held" });
    expect(m.tell).not.toHaveBeenCalled();
  });

  it("stops at a day's worth from one connection", async () => {
    m.room.mockResolvedValue(false);
    expect(await bookFreeCall(call())).toEqual({ ok: false, error: "many" });
    expect(m.room).toHaveBeenCalledWith("call", expect.any(String), 10);
    expect(m.book).not.toHaveBeenCalled();
  });

  it("refuses what the screen refuses, field by field, and keeps nothing", async () => {
    const r = await bookFreeCall(call({ email: "parent@", name: "", phone: "12" }));
    expect(Object.keys((r as { fields: object }).fields).sort()).toEqual([
      "email",
      "name",
      "phone",
    ]);
    expect(m.book).not.toHaveBeenCalled();
  });

  it.each([
    ["today", "2026-12-09T17:15:00-06:00"],
    ["before 10 am", "2026-12-10T09:45:00-06:00"],
    ["9 pm", "2026-12-10T21:00:00-06:00"],
    ["between the quarters", "2026-12-10T17:20:00-06:00"],
  ])("takes no call for %s", async (_, at) => {
    const r = await bookFreeCall(call({ at: Date.parse(at) }));
    expect(Object.keys((r as { fields: object }).fields)).toEqual(["at"]);
  });

  it("answers a filled bot trap like a person, and keeps nothing", async () => {
    expect(await bookFreeCall(call({ company: "spam inc" }))).toEqual({ ok: true, key: null });
    expect(m.book).not.toHaveBeenCalled();
  });

  it("never says booked when it was not kept, and the founder still hears who asked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.book.mockRejectedValue(new Error("down"));
    expect(await bookFreeCall(call())).toEqual({ ok: false, error: "server" });
    expect(m.lost).toHaveBeenCalledWith(expect.objectContaining({ name: "Dana" }), AT);
  });
});

describe("the call of whoever is signed in", () => {
  it("is found by their account and the emails they have proved", async () => {
    m.account.mockResolvedValue({ clerkId: "c_one", email: "x@example.com" });
    expect(await cancelFreeCall("mine")).toEqual({ ok: true });
    expect(m.change).toHaveBeenCalledWith({ userId: "row-c_one", emails: ["x@example.com"] }, null);
  });

  it("is never said to be gone when nobody is signed in, or when it could not be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await cancelFreeCall("mine")).toEqual({ ok: false, error: "signed-out" });
    m.account.mockResolvedValue({ clerkId: "c_one", email: "x@example.com" });
    m.caller.mockRejectedValue(new Error("down"));
    expect(await cancelFreeCall("mine")).toEqual({ ok: false, error: "server" });
    expect(m.change).not.toHaveBeenCalled();
  });
});

describe("the family's own link", () => {
  it("moves the call, or cancels it", async () => {
    expect(await moveFreeCall(KEY, AT)).toEqual({ ok: true });
    expect(m.tell).toHaveBeenLastCalledWith(kept, "moved", KEY);
    expect(await cancelFreeCall(KEY)).toEqual({ ok: true });
    expect(m.change).toHaveBeenLastCalledWith(KEY, null);
    expect(m.tell).toHaveBeenLastCalledWith(kept, "canceled", KEY);
  });

  it("does nothing for a made-up link, or a time that is not offered", async () => {
    expect(await cancelFreeCall("nope")).toEqual({ ok: false, error: "gone" });
    expect(await moveFreeCall(KEY, AT + 60_000)).toEqual({ ok: false, error: "slot" });
    expect(m.change).not.toHaveBeenCalled();
  });

  it("says when the new time is taken, or the call is over", async () => {
    m.change.mockResolvedValueOnce("taken").mockResolvedValueOnce("gone");
    expect(await moveFreeCall(KEY, AT)).toEqual({ ok: false, error: "taken" });
    expect(await moveFreeCall(KEY, AT)).toEqual({ ok: false, error: "gone" });
    expect(m.tell).not.toHaveBeenCalled();
  });
});

it("offers every time when the taken ones cannot be read: the database still refuses", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.taken.mockRejectedValue(new Error("down"));
  expect(await takenCallTimes()).toEqual([]);
});
