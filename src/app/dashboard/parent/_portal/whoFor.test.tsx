// @vitest-environment jsdom
// Private hours bought from the website by a parent of several: which child they are for is always asked, and a child
// who can't have them is named with the reason (2027-01-01: two packages went to a child nobody had picked).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";
import type { ChildLite, ChildView } from "@/lib/parent/view";

const address = vi.hoisted(() => ({ now: "buy=private-10" }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(address.now),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, userId: "p" }),
  useUser: () => ({ isLoaded: true, user: null }),
  useClerk: () => ({ signOut: async () => {} }),
}));
vi.mock("../actions", () => ({
  openBillingAction: vi.fn(),
  openSeatBillingAction: vi.fn(),
  linkWithCodeAction: vi.fn(),
  saveDailyEmailAction: vi.fn(),
  saveAlertsAction: vi.fn(),
  chooseMailAction: vi.fn(),
}));
vi.mock("@/app/dashboard/parent/invite-actions", () => ({
  makeStudentInviteAction: vi.fn(),
  cancelStudentInviteAction: vi.fn(),
  disconnectStudentAction: vi.fn(),
  cancelClaimAction: vi.fn(),
}));
vi.mock("@/app/dashboard/student/_portal/billing/OwnBilling", () => ({ OwnBilling: () => null }));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));

import { Account } from "./Account";
import { Ctx } from "./context";

afterEach(() => {
  cleanup();
  address.now = "buy=private-10";
});
const child = (firstName: string, hours: ChildLite["hours"]): ChildLite => ({
  id: firstName,
  firstName,
  name: `${firstName} Reyes`,
  hours,
});
const open = (children: ChildLite[], shown: Partial<ChildView> = {}) => {
  const sample = sampleView("pro", undefined);
  const data = { ...sample, children, child: { ...sample.child!, ...shown } };
  const nothing = () => {};
  const rest = { setDark: nothing, go: nothing, ask: nothing, say: nothing, refresh: nothing };
  render(
    <Ctx.Provider value={{ data, child: data.child, rail: true, still: true, dark: true, ...rest }}>
      <Account />
    </Ctx.Provider>
  );
};

it("asks with one child left to choose, and says why the others can't", () => {
  open([child("Liam", "cohort"), child("Sofia", "sat-date"), child("Isabella", "open")]);
  expect(screen.getByText("Who are the hours for?")).toBeTruthy();
  const picks = screen.getAllByRole("link", { name: "Choose" });
  expect(picks.map((a) => a.getAttribute("href"))).toEqual([
    "/checkout/start?plan=private-10&for=Isabella",
  ]);
  expect(screen.getByText("Private hours aren't offered with the Cohort.")).toBeTruthy();
  expect(screen.getByText("The SAT date has passed")).toBeTruthy();
});

it("asks nothing of a parent of one", () => {
  open([child("Isabella", "open")]);
  expect(screen.queryByText("Who are the hours for?")).toBeNull();
});

it("Pro asked for on the website: says whether the child shown already has it", () => {
  address.now = "said=pro-parent";
  const two = [child("Liam", "cohort"), child("Sofia", "open")];
  open(two, { firstName: "Liam", pay: null });
  expect(screen.getByText(/^Liam already has Pro, so there's nothing to buy/)).toBeTruthy();
  cleanup();
  open(two, { firstName: "Sofia", pay: "/join/pay/made-up" });
  expect(screen.getByText(/in Plan below to get it for Sofia/)).toBeTruthy();
});
