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
  ["free", {}, "Free until"],
  ["paid", { paid: true }, "Paid until"],
  ["over", { until: "2026-08-31", paid: true }, "Your time ended"],
])(
  "a school whose time is %s reads its day, no price, and can write to us",
  async (_, now, words) => {
    const html = await page(now);
    expect(html).toContain(words);
    expect(html).toContain("12 students have a seat");
    expect(html).toContain('href="mailto:billing@karmanprep.com?subject=Lakeside%20High"');
    expect(html).not.toMatch(/\$\d|Stripe|renewal/);
  }
);
