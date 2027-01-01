import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

/** The school's billing page: until when, and one way to reach us. A school pays by invoice, so no price. */
const m = vi.hoisted(() => ({ until: "2099-08-31", paid: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/access", () => ({
  requireSchoolAdmin: async () => ({ school: { id: "school_1", name: "Lakeside High", ...m } }),
}));
vi.mock("@/lib/school/roster", () => ({ schoolStudentCount: async () => 12 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ prefetch: vi.fn() }) }));

import BillingPage from "./page";

const page = async (now: Partial<typeof m> = {}) => {
  Object.assign(m, { until: "2099-08-31", paid: false }, now);
  return renderToStaticMarkup(await BillingPage());
};

it.each([
  ["not invoiced yet", {}, "License until"],
  ["paid", { paid: true }, "Paid until"],
  ["over", { until: "2026-08-31", paid: true }, "License ended"],
  ["over, never invoiced", { until: "2026-08-31" }, "days left"],
])(
  "a school whose time is %s reads its day, no price, and can write to us",
  async (_, now, words) => {
    const html = await page(now);
    expect(html).toContain(words);
    expect(html).toContain("12 student accounts are in your classes");
    expect(html).toContain('href="mailto:billing@karmanprep.com?subject=Lakeside%20High"');
    expect(html).not.toMatch(/\$\d|Stripe|renewal/);
    // what a school pays, or does not yet, is between it and us
    expect(html).not.toMatch(/\bfree\b|no payment/i);
  }
);
