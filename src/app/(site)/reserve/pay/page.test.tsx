// Who the payment page of a reserved seat opens for: the account that reserved it, and the parent who
// came by the seat's own parent link. And who it never sends round in circles.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  as: vi.fn(async (id: string) => ({ clerkId: id, isImpersonating: false })),
  pay: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: m.auth }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: m.as }));
vi.mock("@/lib/reserve/service", () => ({
  paymentFor: m.pay,
  buyerOf: (r: { buyer: string | null }) => r.buyer,
  referenceOf: () => "KP-1",
}));
vi.mock("@/lib/reserve/ends-line", () => ({ seatEndsLine: async () => null }));
vi.mock("../actions", () => ({ seatPaid: vi.fn(), seatStillOpen: vi.fn() }));
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/reserve/Paid", () => ({ default: () => null }));
vi.mock("@/components/site/reserve/PayStage", () => ({ default: () => null }));

import Notice from "@/components/site/reserve/Notice";
import PayTrouble from "@/components/site/reserve/PayTrouble";
import ReservePayPage from "./page";

const TOKEN = "33333333-3333-4333-8333-333333333333";
const seat = {
  id: "r1",
  buyer: "user_child" as string | null,
  parent_token: TOKEN,
  claim_token: "claim",
  parent_email: "dana@example.com",
  payment_option: "full",
};
const open = (q: { id?: string; s?: string; p?: string } = {}) =>
  ReservePayPage({ searchParams: Promise.resolve({ id: "r1", ...q }) });

beforeEach(() => {
  m.auth.mockResolvedValue({ userId: null });
  m.as.mockImplementation(async (id: string) => ({ clerkId: id, isImpersonating: false }));
  m.pay.mockResolvedValue({ state: "paid", seat });
});

it("opens for the account that made the reservation, with or without an email on it", async () => {
  m.auth.mockResolvedValue({ userId: "user_child" });
  expect((await open()).type).not.toBe(PayTrouble);
});

it("opens for the parent who came by their own link, signed out or signed in as themselves", async () => {
  expect((await open({ p: TOKEN })).type).not.toBe(PayTrouble);
  m.auth.mockResolvedValue({ userId: "user_parent" });
  expect((await open({ p: TOKEN })).type).not.toBe(PayTrouble);
  // and Stripe is told to bring them back by it
  expect(m.pay).toHaveBeenLastCalledWith("r1", "", TOKEN);
});

it("stays shut to everyone else", async () => {
  await expect(open()).rejects.toThrow(
    `redirect:/auth/sign-in?redirect_url=${encodeURIComponent("/reserve/pay?id=r1")}`
  );
  await expect(open({ p: "44444444-4444-4444-8444-444444444444" })).rejects.toThrow("sign-in");
  m.auth.mockResolvedValue({ userId: "user_other" });
  await expect(open()).rejects.toThrow(/^redirect:\/reserve$/);
});

it("says so, never signs out, when the account cannot be read", async () => {
  m.auth.mockResolvedValue({ userId: "user_child" });
  m.as.mockRejectedValue(new Error("down"));
  const page = await open({ s: "cs_1" });
  expect(page.type).toBe(PayTrouble);
  expect(page.props).toEqual({ again: "/reserve/pay?id=r1&s=cs_1" });
  m.auth.mockRejectedValue(new Error("down"));
  expect((await open()).type).toBe(PayTrouble);
});

it("shows the Private hours to use first, to the seat's own account only", async () => {
  const first = { headline: "h", line: "4 left", button: "b", href: "/s" };
  m.pay.mockResolvedValue({ state: "hours", seat, first });
  await expect(open()).rejects.toThrow("sign-in");
  m.auth.mockResolvedValue({ userId: "user_child" });
  const page = await open();
  expect(page.type).toBe(Notice);
  expect(page.props).toEqual(first);
});

it("says before paying what comes back if they cancel, with the seat's own day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-02T18:00:00Z") });
  m.auth.mockResolvedValue({ userId: "user_child" });
  const said = async (payment_option: string) => {
    const open_ = { ...seat, program_id: "cohort-may-2027", payment_option };
    m.pay.mockResolvedValue({ state: "open", seat: open_, clientSecret: "x", tapSecret: "" });
    const stage = JSON.stringify(await open(), (k, v) => (k === "_owner" ? undefined : v));
    return stage;
  };
  expect(await said("full")).toContain(
    "Free to cancel before February 1, when Pro opens. From that day until the first class, $95 is kept and you get the rest back."
  );
  expect(await said("installments")).toContain("Free to cancel before February 15,");
  vi.setSystemTime(new Date("2027-02-20T18:00:00Z"));
  const late = await said("installments");
  vi.useRealTimers();
  expect(late).toContain("Pro opens right away with this seat.");
  expect(late).toContain("To cancel, write to billing@karmanprep.com.");
  expect(late).not.toContain("Free to cancel");
});
