import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

/** The school's billing page: what the one button does, by the renewal's state. */
const m = vi.hoisted(() => ({ status: "canceled", confirm: vi.fn(async (_: string) => true) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/access", () => ({
  requireSchoolAdmin: async () => ({
    school: {
      id: "school_1",
      billingStatus: m.status,
      freeUntil: "2026-08-31",
      stripeSubscriptionId: null,
    },
  }),
}));
vi.mock("@/lib/school/roster", () => ({ schoolStudentCount: async () => 12 }));
vi.mock("@/lib/school/seat-sync", () => ({ syncSeatQuantity: vi.fn() }));
vi.mock("../../admin-actions", () => ({
  confirmRenewal: m.confirm,
  startRenewal: vi.fn(),
  openBilling: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import BillingPage from "./page";

const page = async (renewal?: string) =>
  renderToStaticMarkup(await BillingPage({ searchParams: Promise.resolve({ renewal }) }));

it("a school that canceled is offered the renewal again, and coming back from Stripe confirms it", async () => {
  expect(await page()).toContain("Set up renewal");
  expect(m.confirm).not.toHaveBeenCalled();
  await page("cs_test_1");
  expect(m.confirm).toHaveBeenCalledWith("cs_test_1");
});

it("a school whose renewal is set opens Stripe instead", async () => {
  m.status = "active";
  m.confirm.mockClear();
  expect(await page("cs_test_1")).toContain("Open billing in Stripe");
  expect(m.confirm).not.toHaveBeenCalled();
});

it("a school in its free year is quoted no price: it is agreed with them", async () => {
  m.status = "free_year";
  const html = await page();
  expect(html).not.toMatch(/\$\d|Set up renewal/);
  expect(html).toContain("12");
});
