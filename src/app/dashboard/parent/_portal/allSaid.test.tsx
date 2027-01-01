// @vitest-environment jsdom
// What a paying parent could not find (payment tests, 2027-01-01): the address for a bill, which left once the
// family paid, and the Pro guarantee's own rules: no target from a high start, what ends it, and its own terms.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false, userId: null }),
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({ signOut: async () => {} }),
}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
vi.mock("../actions", () => ({
  chooseMailAction: vi.fn(),
  openBillingAction: vi.fn(),
  saveAlertsAction: vi.fn(),
  saveDailyEmailAction: vi.fn(),
}));
vi.mock("../invite-actions", () => ({
  cancelStudentInviteAction: vi.fn(),
  makeStudentInviteAction: vi.fn(),
  disconnectStudentAction: vi.fn(),
}));
vi.mock("@/app/dashboard/student/_portal/billing/OwnBilling", () => ({
  OwnBilling: () => <p>Their own plan</p>,
}));
vi.mock("@/components/portal-kit/You", () => ({ You: () => null }));

import { sampleView } from "@/app/dev/parent/samples";
import { CONTACT } from "@/lib/marketing/offer";
import type { ChildView } from "@/lib/parent/view";
import { PRO_ENDS, PRO_WORDS } from "@/lib/pro-guarantee/words";
import { Account } from "./Account";
import { Ctx, type ParentPortal } from "./context";
import { Guarantee } from "./Guarantee";

afterEach(cleanup);

const base = sampleView("private", undefined);
const show = (page: React.ReactNode, over: Partial<ChildView> = {}) => {
  const child = { ...base.child, ...over } as ChildView;
  const portal = {
    ...{ data: { ...base, child }, child, rail: true, still: true, dark: true },
    ...{ setDark: () => {}, go: () => {}, ask: () => {}, say: () => {}, refresh: () => {} },
  } as ParentPortal;
  return render(<Ctx.Provider value={portal}>{page}</Ctx.Provider>);
};

it.each([true, false])("names the address for a bill (the family pays: %s)", (canManage) => {
  show(<Account />, { billing: { ...base.child.billing, canManage } });
  expect(screen.getByRole("link", { name: CONTACT.billing })).toBeTruthy();
});

it("says every rule of the Pro guarantee, and opens the guarantee's own terms", () => {
  const pro = { phase: "no-start", start: null, target: null, items: [], claim: null };
  show(<Guarantee />, { guarantee: null, promise: null, pro } as unknown as Partial<ChildView>);
  expect(document.body.textContent).toContain(PRO_WORDS.parentPhase["no-target"]);
  expect(screen.getByText(PRO_ENDS)).toBeTruthy();
  expect(screen.getByText("Terms").closest("a")?.getAttribute("href")).toBe("/terms#pro-guarantee");
});

it("says what opens on the day, which is Pro and not the class", () => {
  const cohortOpens = { at: "2027-02-15T06:00:00Z", full: false };
  show(<Account />, { cohortOpens } as Partial<ChildView>);
  expect(screen.getByText(/^Everything in Pro opens on February 15/)).toBeTruthy();
});
