// @vitest-environment jsdom
// What a paying parent could not find (payment tests, 2027-01-01): the address for a bill, which left once the
// family paid, and the Pro guarantee's own rules: no target from a high start, what ends it, and its own terms.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  show(<Account />, { billing: { ...base.child!.billing, canManage } });
  expect(screen.getByRole("link", { name: CONTACT.billing })).toBeTruthy();
});

it("with nobody connected, still shows a paid seat and the address for a bill", () => {
  const seat = {
    ...{ name: "Max", path: null, asked: false, billingId: null, toCome: null, deposit: false },
    classWords: "For the May 1 SAT.",
  };
  const portal = {
    ...{ data: { ...base, children: [], child: null, seats: [seat] }, child: null },
    ...{ rail: true, still: true, dark: true, setDark: () => {}, go: () => {}, ask: () => {} },
    ...{ say: () => {}, refresh: () => {} },
  } as unknown as ParentPortal;
  render(
    <Ctx.Provider value={portal}>
      <Account />
    </Ctx.Provider>
  );
  expect(screen.getByText("Max's seat")).toBeTruthy();
  expect(screen.getByRole("link", { name: CONTACT.billing })).toBeTruthy();
});

it("tells the one who paid for Pro what became of it, and how to cancel a seat paid in full", () => {
  const ended = "Ava's Pro plan has ended, so it isn't billed again.";
  const billing = { ...base.child!.billing, canManage: true, renewing: false };
  show(<Account />, {
    billing: { ...billing, ended, paysSeat: true },
    cohortOpens: { at: "2027-02-01T12:00:00Z", full: true },
  });
  expect(screen.getByText(ended)).toBeTruthy();
  expect(screen.getByText(/To cancel the seat, email/)).toBeTruthy();
});

it("says every rule of the Pro guarantee, and opens the guarantee's own terms", () => {
  const pro = { phase: "no-start", start: null, target: null, items: [], claim: null };
  show(<Guarantee />, { guarantee: null, promise: null, pro } as unknown as Partial<ChildView>);
  expect(document.body.textContent).toContain(PRO_WORDS.parentPhase["no-target"]);
  expect(screen.getByText(PRO_ENDS)).toBeTruthy();
  expect(screen.getByText("Terms").closest("a")?.getAttribute("href")).toBe("/terms#pro-guarantee");
});

it("before disconnecting, says that the family pays for a plan that goes on, and where to find it", () => {
  const ask = (renewing: boolean) => {
    show(<Account />, { billing: { ...base.child!.billing, canManage: true, renewing } });
    fireEvent.click(screen.getByRole("button", { name: /^Disconnect/ }));
  };
  ask(true);
  expect(
    screen.getByText(/You pay for their Pro, and it goes on until you cancel it/)
  ).toBeTruthy();
  cleanup();
  const year = {
    canManage: true,
    renewing: true,
    once: true as const,
    firstAt: "2027-01-05T18:00:00Z",
  };
  show(<Account />, { billing: { ...base.child!.billing, ...year } });
  fireEvent.click(screen.getByRole("button", { name: /^Disconnect/ }));
  expect(
    screen.getByText(/it doesn't renew\. Its first payment is on January 5, 2027\./)
  ).toBeTruthy();
  cleanup();
  ask(false);
  expect(screen.queryByText(/You pay for their Pro/)).toBeNull();
});

it("says what opens on the day, which is Pro and not the class", () => {
  const cohortOpens = { at: "2027-02-15T06:00:00Z", full: false };
  show(<Account />, { cohortOpens } as Partial<ChildView>);
  expect(screen.getByText(/^Everything in Pro opens on February 15/)).toBeTruthy();
});

it("reads the plan again as the question opens: it may have been canceled or kept on another device", () => {
  const refresh = vi.fn();
  const portal = {
    ...{ data: base, child: base.child, rail: true, still: true, dark: true, refresh },
    ...{ setDark: () => {}, go: () => {}, ask: () => {}, say: () => {} },
  } as unknown as ParentPortal;
  render(
    <Ctx.Provider value={portal}>
      <Account />
    </Ctx.Provider>
  );
  fireEvent.click(screen.getAllByRole("button", { name: /^Disconnect/ })[0]);
  expect(refresh).toHaveBeenCalledTimes(1);
});
