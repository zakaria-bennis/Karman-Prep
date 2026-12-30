// "Theo didn't come": the session is marked missed once it has begun, never over a status that went
// out, and Undo puts it back as held.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rows: [{ id: "b" }] as { id: string }[],
  update: vi.fn(),
  only: vi.fn(),
  token: vi.fn(async () => {}),
  pay: vi.fn(async () => {}),
  back: vi.fn(async () => true),
}));
vi.mock("@/lib/supabase/server", () => {
  const q: Record<string, unknown> = {};
  q.update = (f: unknown) => (m.update(f), q);
  q.in = (_: string, s: unknown) => (m.only(s), q);
  q.eq = q.or = () => q;
  q.select = async () => ({ data: m.rows, error: null });
  return { createAdminClient: () => ({ from: () => q }) };
});
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: vi.fn(async () => ({ userId: "t", kind: "staff" })),
  ownsBooking: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/status-server", () => ({}));
vi.mock("@/lib/supabase/queries/tokens", () => ({ consumeTokenForBooking: m.token }));
vi.mock("@/lib/tutor-pay/missed", () => ({ payMissed: m.pay, unpayMissed: m.back }));
vi.mock("@/lib/tutor-portal/links", () => ({}));
vi.mock("@/lib/tutor-portal/zoom", () => ({}));
vi.mock("@/lib/tutor-portal/fireflies", () => ({}));
vi.mock("@/lib/tutor-portal/secrets", () => ({}));

import { ownsBooking } from "@/lib/tutor-portal/access";
import { actionNoShow } from "./status-actions";

const bookingId = "11111111-1111-4111-8111-111111111111";
const begun = (minutes: number) =>
  vi
    .mocked(ownsBooking)
    .mockResolvedValue({ start: new Date(Date.now() - minutes * 60_000).toISOString() } as never);

beforeEach(() => {
  vi.clearAllMocks();
  m.rows = [{ id: "b" }];
});

describe("a student who didn't come", () => {
  it("marks the session missed, uses the hour and pays the tutor", async () => {
    begun(70);
    expect((await actionNoShow({ bookingId, undo: false })).ok).toBe(true);
    expect(m.update).toHaveBeenCalledWith({ status: "no_show" });
    expect(m.token).toHaveBeenCalledWith({ bookingId, reason: "no_show" });
    expect(m.pay).toHaveBeenCalledWith([bookingId]);
  });

  it("says so when the pay was not made, and can be pressed again", async () => {
    begun(70);
    m.pay.mockRejectedValueOnce(new Error("down"));
    expect((await actionNoShow({ bookingId, undo: false })).ok).toBe(false);
    expect(m.only).toHaveBeenCalledWith(["scheduled", "completed", "no_show"]);
    expect((await actionNoShow({ bookingId, undo: false })).ok).toBe(true);
  });

  it("stays missed once its pay is on its way", async () => {
    begun(70);
    m.back.mockResolvedValueOnce(false);
    expect((await actionNoShow({ bookingId, undo: true })).ok).toBe(false);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("puts it back as held on Undo, and only a missed one", async () => {
    begun(70);
    expect((await actionNoShow({ bookingId, undo: true })).ok).toBe(true);
    expect(m.update).toHaveBeenCalledWith({ status: "completed" });
    expect(m.only).toHaveBeenCalledWith(["no_show"]);
    expect(m.token).not.toHaveBeenCalled();
  });

  it("is refused before the session begins, for someone else's, and once a status went out", async () => {
    begun(-30);
    expect((await actionNoShow({ bookingId, undo: false })).ok).toBe(false);
    vi.mocked(ownsBooking).mockResolvedValue(null as never);
    expect((await actionNoShow({ bookingId, undo: false })).ok).toBe(false);
    expect(m.update).not.toHaveBeenCalled();
    begun(70);
    m.rows = [];
    expect((await actionNoShow({ bookingId, undo: false })).ok).toBe(false);
    expect(m.token).not.toHaveBeenCalled();
  });
});
