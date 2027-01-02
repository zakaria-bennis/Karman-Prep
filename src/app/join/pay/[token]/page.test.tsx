// @vitest-environment jsdom
// A pay link that no longer works still leads somewhere: its page has the two ways on that its sister pages have.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const held = vi.hoisted(() => ({ student: null as unknown }));
vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
vi.mock("@/lib/checkout/parent-pay", () => ({
  payStudent: async () => held.student,
  parentPaid: vi.fn(),
  paidPath: vi.fn(),
}));
vi.mock("@/lib/checkout/deposit-line", () => ({ givenProLine: async () => null }));
vi.mock("@/lib/checkout/payer-here", () => ({ heldPayer: vi.fn(), holdPayer: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn() }));
vi.mock("@/components/parent/SwitchAccount", () => ({ SwitchAccount: () => null }));
vi.mock("./PayOffer", () => ({ default: () => null }));
vi.mock("./PayDone", () => ({ default: () => null }));

import PayForStudentPage from "./page";

afterEach(cleanup);

it("offers the parent portal and the home page when the link is not good", async () => {
  render(
    await PayForStudentPage({
      params: Promise.resolve({ token: "gone" }),
      searchParams: Promise.resolve({}),
    })
  );
  const to = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");
  expect(to(/parent portal/i)).toBe("/dashboard/parent");
  expect(to(/home page/i)).toBe("/");
});

it("says a student has Pro from their school or their tutor, and sells nothing", async () => {
  const open = (giver: "school" | "tutor" | "unread") => {
    held.student = { id: "s", clerkId: "c", firstName: "Maya", open: true, giver, trialDays: 7 };
    return PayForStudentPage({
      params: Promise.resolve({ token: "t" }),
      searchParams: Promise.resolve({}),
    });
  };
  render(await open("school"));
  expect(screen.getByText("Maya’s school provides Pro")).toBeInTheDocument();
  expect(screen.getByText(/^No payment is required\./)).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
  cleanup();
  render(await open("tutor"));
  expect(screen.getByText("Maya’s tutor provides Pro")).toBeInTheDocument();
  expect(screen.getByText(/contact Maya’s tutor\.$/)).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
  await expect(open("unread")).rejects.toThrow("could not be read");
});
