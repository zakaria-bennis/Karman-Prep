// The Reserve form's calls act for the signed-in account alone: nobody signed out, and never for the
// person an admin is only viewing as.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  signedIn: null as string | null,
  payable: vi.fn(async (_id: string, _by: unknown, _told: string | null) => true),
  profile: null as null | { clerkId: string; email: string; viewing: boolean },
}));
const service = vi.hoisted(() => ({
  startReservation: vi.fn(async () => ({ ok: true, value: { id: "r1" } })),
  saveDetails: vi.fn(async () => ({ ok: true, value: null })),
  checkoutReservation: vi.fn(async () => ({ ok: true, value: { url: "/reserve/pay?id=r1" } })),
  paymentFor: vi.fn(),
}));
const limit = vi.hoisted(() => ({
  withinLimit: vi.fn(async () => true),
  actionIp: async () => "203.0.113.7",
}));
vi.mock("@/lib/reserve/buyer", () => ({
  reservingAccount: async () =>
    m.profile && !m.profile.viewing ? { clerkId: m.profile.clerkId, email: m.profile.email } : null,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.signedIn }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId }),
}));
vi.mock("@/lib/reserve/hours-first", () => ({ stillPayable: m.payable }));
vi.mock("@/lib/reserve/service", () => service);
const saveRegistration = vi.hoisted(() => vi.fn(async () => ({ ok: true, value: null })));
vi.mock("@/lib/reserve/registration", () => ({ saveRegistration }));
vi.mock("@/lib/security/rate-limit", () => limit);

const day = vi.hoisted(() => ({ take: vi.fn(), giveBack: vi.fn(async () => {}) }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: day.take }));
const sendSeatToParent = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/reserve/to-parent", () => ({ sendSeatToParent }));

import {
  payForSeat,
  saveEmail,
  saveNames,
  saveStart,
  seatPaid,
  seatStillOpen,
  sendToParent,
} from "./actions";

const me = { clerkId: "user_me", email: "me@example.com" };
beforeEach(() => {
  vi.clearAllMocks();
  day.take.mockResolvedValue({ ok: true, left: 1, giveBack: day.giveBack });
  m.profile = null;
  m.signedIn = null;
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
  expect(saveRegistration).not.toHaveBeenCalled();
});

it("passes on why a seat must wait for Private hours", async () => {
  m.profile = { ...me, viewing: false };
  const no = { ok: false, error: "hours", line: "4 left" };
  for (const step of [service.startReservation, service.saveDetails, service.checkoutReservation])
    step.mockResolvedValueOnce(no as never);
  limit.withinLimit.mockResolvedValue(true);
  for (const call of [saveEmail, saveNames, payForSeat]) expect(await call({})).toEqual(no);
});

it("asks for the pay button as whoever is signed in, and looks nothing up for a malformed question", async () => {
  const reservationId = "11111111-1111-4111-8111-111111111111";
  for (const bad of [
    undefined,
    "r1",
    {},
    { reservationId: "r1" },
    { reservationId, parentToken: 1 },
  ])
    expect(await seatStillOpen(bad)).toBe(false);
  expect(m.payable).not.toHaveBeenCalled();
  await seatStillOpen({ reservationId });
  const nobody = { clerkId: null, parentToken: "" };
  expect(m.payable).toHaveBeenLastCalledWith(reservationId, nobody, null);
  m.signedIn = "user_me";
  await seatStillOpen({ reservationId, parentToken: "link", told: "Pro ends" });
  const me = { clerkId: "user_me", parentToken: "link" };
  expect(m.payable).toHaveBeenLastCalledWith(reservationId, me, "Pro ends");
});

it("says of a payment only how it stands", async () => {
  service.paymentFor.mockResolvedValueOnce({ state: "hours", first: { line: "4 left" } });
  expect(await seatPaid("r1", "cs_1")).toEqual({ state: "open" });
  service.paymentFor.mockResolvedValueOnce({ state: "paid" });
  expect(await seatPaid("r1", "cs_1")).toEqual({ state: "paid" });
});

it("sends a seat to a parent a few times a day", async () => {
  m.profile = { ...me, viewing: false };
  limit.withinLimit.mockResolvedValue(true);
  const reservationId = "11111111-1111-4111-8111-111111111111";
  expect(await sendToParent({ reservationId })).toBe("sent");
  expect(day.take).toHaveBeenCalledWith("seat-parent:user_me", 5);
  expect(day.giveBack).not.toHaveBeenCalled();
  day.take.mockResolvedValueOnce({ ok: false, why: "limit" });
  expect(await sendToParent({ reservationId })).toBe("many");
  day.take.mockResolvedValueOnce({ ok: false, why: "error" });
  expect(await sendToParent({ reservationId })).toBe("failed");
  expect(sendSeatToParent).toHaveBeenCalledTimes(1);
});

it("saves the first answers with whoever is signed in", async () => {
  limit.withinLimit.mockResolvedValue(true);
  await saveStart({ a: 1 });
  m.signedIn = "user_me";
  await saveStart({ a: 2 });
  expect(saveRegistration.mock.calls).toEqual([
    [{ a: 1 }, null],
    [{ a: 2 }, "user_me"],
  ]);
});

it("does not count an email to a parent that did not go", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.profile = { ...me, viewing: false };
  limit.withinLimit.mockResolvedValue(true);
  const reservationId = "11111111-1111-4111-8111-111111111111";
  sendSeatToParent.mockResolvedValueOnce(false);
  expect(await sendToParent({ reservationId })).toBe("failed");
  sendSeatToParent.mockRejectedValueOnce(new Error("down"));
  expect(await sendToParent({ reservationId })).toBe("failed");
  expect(day.giveBack).toHaveBeenCalledTimes(2);
});
