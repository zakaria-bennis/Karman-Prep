// The Reserve form's calls act for the signed-in account alone: nobody signed out, and never for the
// person an admin is only viewing as.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  profile: null as null | { clerkId: string; email: string; viewing: boolean },
}));
const service = vi.hoisted(() => ({
  startReservation: vi.fn(async () => ({ ok: true, value: { id: "r1" } })),
  saveDetails: vi.fn(async () => ({ ok: true, value: null })),
  checkoutReservation: vi.fn(async () => ({ ok: true, value: { url: "/reserve/pay?id=r1" } })),
  saveRegistration: vi.fn(async () => ({ ok: true, value: null })),
}));
const limit = vi.hoisted(() => ({
  withinLimit: vi.fn(async () => true),
  actionIp: async () => "203.0.113.7",
}));
vi.mock("@/lib/reserve/buyer", () => ({
  reservingAccount: async () =>
    m.profile && !m.profile.viewing ? { clerkId: m.profile.clerkId, email: m.profile.email } : null,
}));
vi.mock("@/lib/reserve/service", () => service);
vi.mock("@/lib/security/rate-limit", () => limit);

import { payForSeat, saveEmail, saveNames, saveStart } from "./actions";

const me = { clerkId: "user_me", email: "me@example.com" };
beforeEach(() => {
  vi.clearAllMocks();
  m.profile = null;
});

it("does nothing for a signed-out visitor, or while an admin views as someone", async () => {
  for (const profile of [null, { ...me, viewing: true }]) {
    m.profile = profile;
    for (const call of [saveEmail, saveNames, payForSeat])
      expect(await call({})).toEqual({ ok: false, error: "server" });
  }
  expect(service.startReservation).not.toHaveBeenCalled();
  expect(service.saveDetails).not.toHaveBeenCalled();
  expect(service.checkoutReservation).not.toHaveBeenCalled();
});

it("hands the signed-in account to each step", async () => {
  m.profile = { ...me, viewing: false };
  expect(await saveEmail({})).toEqual({ ok: true, id: "r1" });
  expect(await saveNames({ a: 1 })).toEqual({ ok: true });
  expect(await payForSeat({ b: 1 })).toEqual({ ok: true, url: "/reserve/pay?id=r1" });
  expect(service.saveDetails).toHaveBeenCalledWith({ a: 1 }, me);
  expect(service.checkoutReservation).toHaveBeenCalledWith({ b: 1 }, me);
});

it("stops a stream of payments or of answers", async () => {
  m.profile = { ...me, viewing: false };
  limit.withinLimit.mockResolvedValue(false);
  expect(await payForSeat({})).toEqual({ ok: false, error: "server" });
  expect(await saveStart({})).toEqual({ ok: false, error: "server" });
  expect(limit.withinLimit.mock.calls).toEqual([
    ["form", "user_me"],
    ["form", "203.0.113.7"],
  ]);
  expect(service.checkoutReservation).not.toHaveBeenCalled();
  expect(service.saveRegistration).not.toHaveBeenCalled();
});

it("passes on why a seat must wait for Private hours", async () => {
  m.profile = { ...me, viewing: false };
  const no = { ok: false, error: "hours", line: "4 left" };
  for (const step of [service.startReservation, service.saveDetails, service.checkoutReservation])
    step.mockResolvedValueOnce(no as never);
  limit.withinLimit.mockResolvedValue(true);
  for (const call of [saveEmail, saveNames, payForSeat]) expect(await call({})).toEqual(no);
});
