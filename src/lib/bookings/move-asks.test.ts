// A Karman tutor asks, and only the founder moves the session. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  booking: null as Record<string, unknown> | null,
  move: vi.fn(),
  alert: vi.fn(async () => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/supabase/queries/bookings", () => ({ findBookingById: async () => h.booking }));
vi.mock("@/lib/integrations/cal", () => ({
  CalAdapterError: class extends Error {
    statusCode = 400;
  },
}));
vi.mock("@/lib/billing/alerts", () => ({ alertGrouped: h.alert }));
vi.mock("./move", () => ({ carryOutMove: h.move }));
vi.mock("./state", () => ({ takeLock: async () => ({ until: "x" }), dropLock: async () => {} }));

import { CalAdapterError } from "@/lib/integrations/cal";
import { asksOf, askToMove, keepWhereItIs, moveAsAsked, takeBackAsk } from "./move-asks";

const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const from = at(3);
const to = at(4);
const ask = (more = {}) =>
  askToMove({ bookingId: "b1", tutorId: "t1", tutor: "Nina", student: "Ana", from, to, ...more });
const mine = () =>
  asksOf("t1", [{ id: "b1", scheduled_start: String(h.booking!.scheduled_start) }]);
const idOf = async () => {
  const c = h.client as {
    from: (t: string) => { select: (c: string) => Promise<{ data: { id: string }[] }> };
  };
  return (await c.from("session_move_asks").select("id")).data.map((r) => r.id);
};

beforeEach(() => {
  vi.clearAllMocks();
  h.booking = {
    id: "b1",
    student_id: "s1",
    status: "scheduled",
    scheduled_start: from,
    cal_booking_uid: "cal_1",
  };
  h.client = memorySupabase({
    session_move_asks: [],
    users: [{ id: "s1", time_zone: "America/New_York" }],
  }).client;
  h.move.mockResolvedValue({ ok: true, booking: {} });
});

describe("asking to move a session", () => {
  it("keeps one ask a session: asking again changes its time", async () => {
    expect(await ask()).toBe(true);
    expect(await ask({ to: at(5) })).toBe(true);
    expect(await idOf()).toHaveLength(1);
    expect(h.move).not.toHaveBeenCalled();
    expect(h.alert).toHaveBeenCalledTimes(2);
  });

  it("is shown to the tutor until the session has another time", async () => {
    await ask();
    expect((await mine()).get("b1")).toEqual({ to, kept: false });
    h.booking!.scheduled_start = at(9);
    expect((await mine()).size).toBe(0);
  });
});

describe("taking an ask back", () => {
  it("leaves nothing for the founder to move, and the tutor can ask again", async () => {
    await ask();
    const [id] = await idOf();
    expect(await takeBackAsk("b1", "someone else", to)).toBe("already");
    expect(await takeBackAsk("b1", "t1", to)).toBe("back");
    // pressed again in another window
    expect(await takeBackAsk("b1", "t1", to)).toBe("already");
    expect((await mine()).size).toBe(0);
    expect((await moveAsAsked(id, to, "admin")).ok).toBe(false);
    expect(h.move).not.toHaveBeenCalled();
    expect(await ask()).toBe(true);
  });

  it("is too late once he has answered", async () => {
    await ask();
    const [id] = await idOf();
    await keepWhereItIs(id);
    expect(await takeBackAsk("b1", "t1", to)).toBe("answered");
    expect((await mine()).get("b1")).toEqual({ to, kept: true });
  });
});

describe("the founder's answer", () => {
  it("moves it as asked, at no cost to the student, once", async () => {
    await ask();
    const [id] = await idOf();
    expect(await moveAsAsked(id, to, "admin")).toEqual({ ok: true });
    expect(h.move).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        newStart: to,
        by: "admin",
        byKarman: true,
        usesPass: false,
        zone: "America/New_York",
      })
    );
    expect((await moveAsAsked(id, to, "admin")).ok).toBe(false);
    expect(h.move).toHaveBeenCalledTimes(1);
  });

  it("leaves it where it is, and the tutor sees that", async () => {
    await ask();
    const [id] = await idOf();
    expect(await keepWhereItIs(id)).toEqual({ ok: true });
    expect((await mine()).get("b1")).toEqual({ to, kept: true });
    expect((await moveAsAsked(id, to, "admin")).ok).toBe(false);
  });

  it("moves nothing when the family changed it first, or the tutor suggests another time since", async () => {
    await ask();
    const [id] = await idOf();
    expect((await moveAsAsked(id, at(6), "admin")).ok).toBe(false);
    h.booking!.scheduled_start = at(9);
    expect((await moveAsAsked(id, to, "admin")).ok).toBe(false);
    h.booking = { ...h.booking, scheduled_start: from, status: "cancelled" };
    expect((await moveAsAsked(id, to, "admin")).ok).toBe(false);
    expect(h.move).not.toHaveBeenCalled();
  });

  it("still waits when the calendar refuses the time", async () => {
    await ask();
    const [id] = await idOf();
    h.move.mockResolvedValue({
      ok: false,
      calendar: new (CalAdapterError as unknown as new () => Error)(),
    });
    const r = await moveAsAsked(id, to, "admin");
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("isn't open") });
    expect((await mine()).get("b1")).toEqual({ to, kept: false });
  });
});
