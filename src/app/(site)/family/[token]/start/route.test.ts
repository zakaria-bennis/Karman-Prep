// The way on from a paid family link: only the parent who paid takes the order, by an email they have proved.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  clerk: null as string | null,
  staff: false,
  emails: [] as string[],
  order: {} as Record<string, unknown>,
  parent: vi.fn(),
  saved: [] as unknown[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.clerk }) }));
vi.mock("@/lib/auth/proven-emails", () => ({ provenEmails: async () => m.emails }));
vi.mock("@/lib/checkout/origin", () => ({ visitorOrigin: () => "https://karmanprep.com" }));
vi.mock("@/lib/checkout/keep-phone", () => ({ keepPhone: vi.fn() }));
vi.mock("@/lib/parent/account", () => ({ becomeParent: m.parent }));
vi.mock("@/lib/parent/invites", () => ({ askToConnect: vi.fn() }));
vi.mock("@/lib/reserve/buyer", () => ({
  reservingAccount: async () => (m.staff ? null : { clerkId: m.clerk, email: "x@example.com" }),
}));
vi.mock("@/lib/private-orders/store", () => ({
  orderByLink: async () => m.order,
  sure: (r: { data: unknown }) => r.data,
  orders: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const f of ["eq", "is"]) q[f] = () => q;
      q.select = () => q;
      q.update = (v: unknown) => (m.saved.push(v), q);
      q.maybeSingle = async () => ({ data: { id: `row-${m.clerk}` } });
      q.then = (ok: (v: unknown) => unknown) => ok({ data: [{ id: "o1" }] });
      return q;
    },
  }),
}));
import { GET } from "./route";

const go = async () => {
  const r = await GET(new NextRequest("https://karmanprep.com/family/T/start"), {
    params: Promise.resolve({ token: "T" }),
  });
  return r.headers.get("location")!.replace("https://karmanprep.com", "");
};
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(m, { clerk: "dana", staff: false, emails: ["dana@example.com"], saved: [] });
  m.order = {
    ...{ id: "o1", paid_checkout: "cs_1", payer_id: null, payer_email: "dana@example.com" },
    ...{ payer_phone: null, students: [] },
  };
  m.parent.mockResolvedValue({ ok: true, userId: "row-dana" });
});

it("the parent who paid holds the order from here on", async () => {
  expect(await go()).toBe("/dashboard/parent");
  expect(m.saved).toEqual([{ payer_id: "row-dana" }]);
});

it("signed out, they make their account and come back", async () => {
  m.clerk = null;
  expect(await go()).toBe("/auth/sign-up?redirect_url=%2Ffamily%2FT%2Fstart");
});

it("anybody else is asked to sign in as the payer, and their account is not touched", async () => {
  // a student opening the family's link, before their account was ever used
  m.emails = ["maya@example.com"];
  expect(await go()).toBe("/family/T?who=payer");
  m.emails = [];
  expect(await go()).toBe("/family/T?who=payer");
  m.staff = true;
  expect(await go()).toBe("/family/T?who=payer");
  expect(m.parent).not.toHaveBeenCalled();
  expect(m.saved).toEqual([]);
});

it("an order that has its parent opens for that account alone", async () => {
  m.order.payer_id = "row-dana";
  expect(await go()).toBe("/dashboard/parent");
  m.clerk = "sam";
  expect(await go()).toBe("/family/T?who=payer");
  expect(m.parent).not.toHaveBeenCalled();
});
