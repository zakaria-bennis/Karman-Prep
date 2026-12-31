// @vitest-environment jsdom
// Small gaps of the parent portal: a class missed needs no note (G3), more than twelve sessions (G4), nothing promised
// after the last class (G5), a missed session only where there are sessions (G11), and a bill that did not load is
// never called Free (G14).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";
import { NO_NOTE, sendMessageInput } from "@/lib/parent/messages-model";
import type { ChildView } from "@/lib/parent/view";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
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
  markReadAction: vi.fn(),
  sendMessageAction: vi.fn(),
}));
vi.mock("@/app/dashboard/parent/invite-actions", () => ({
  makeStudentInviteAction: vi.fn(),
  cancelStudentInviteAction: vi.fn(),
  disconnectStudentAction: vi.fn(),
}));
vi.mock("@/app/dashboard/student/_portal/billing/OwnBilling", () => ({ OwnBilling: () => null }));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));

import { Account } from "./Account";
import { Ctx, type ParentPortal } from "./context";
import { Schedule } from "./Schedule";
import { Sheet } from "./Sheet";

afterEach(cleanup);
const page = (
  plan: Parameters<typeof sampleView>[0],
  over: Partial<ChildView>,
  what: React.ReactNode
) => {
  const data = sampleView(plan, undefined);
  const child = { ...data.child!, ...over };
  const value: ParentPortal = {
    data: { ...data, child },
    child,
    rail: true,
    still: true,
    dark: true,
    setDark: () => {},
    go: () => {},
    ask: () => {},
    say: () => {},
    refresh: () => {},
  };
  return render(<Ctx.Provider value={value}>{what}</Ctx.Provider>);
};
const classOf = (n: number) => ({
  id: `c${n}`,
  kind: "Class" as const,
  startsAt: new Date(Date.UTC(2026, 9, 1 + n, 23)).toISOString(),
  endsAt: new Date(Date.UTC(2026, 9, 2 + n, 1)).toISOString(),
  with: null,
  status: "completed",
  joinUrl: null,
});

it("says a class will be missed without a note, but never sends an empty message", () => {
  const send = () => screen.getByRole<HTMLButtonElement>("button", { name: "Send" });
  page("cohort", {}, <Sheet ask={{ kind: "miss_class", sessionId: "a" }} onClose={() => {}} />);
  expect(send().disabled).toBe(false);
  cleanup();
  page("cohort", {}, <Sheet ask={{ kind: "message" }} onClose={() => {}} />);
  expect(send().disabled).toBe(true);
  const id = "00000000-0000-4000-8000-000000000001";
  const said = { studentId: id, to: "tutor", sessionId: id, body: "  " };
  expect(sendMessageInput.parse({ ...said, kind: "miss_class" }).body).toBe(NO_NOTE);
  expect(sendMessageInput.safeParse({ ...said, kind: "message" }).success).toBe(false);
});

it("shows the sessions after the twelfth", () => {
  page(
    "cohort",
    { upcoming: [], past: Array.from({ length: 15 }, (_, n) => classOf(n)) },
    <Schedule />
  );
  expect(screen.getByText("No classes coming up")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Past" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(12);
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(15);
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
});

it("promises the next class only before the first one", () => {
  page("cohort", { upcoming: [], past: [] }, <Schedule />);
  expect(screen.getByText(/next class shows here/)).toBeInTheDocument();
});

it("has the missed session switch only on a plan with sessions", () => {
  const missed = () => screen.queryByRole("switch", { name: "Alert when a session is missed" });
  page("cohort", {}, <Account />);
  expect(missed()).toBeInTheDocument();
  cleanup();
  page("usual", {}, <Account />);
  expect(screen.getByRole("switch", { name: "Alert when homework is late" })).toBeInTheDocument();
  expect(missed()).toBeNull();
});

it("never calls a plan Free when the bill did not load", () => {
  const free = { planId: "free" as const, planName: "Free", pay: "/join/pay/x", guaranteed: false };
  page("usual", free, <Account />);
  expect(screen.getByText("Free")).toBeInTheDocument();
  cleanup();
  page("usual", { ...free, failed: ["billing"] }, <Account />);
  expect(screen.queryByText("Free")).toBeNull();
  expect(screen.queryByRole("link", { name: /^Get / })).toBeNull();
});
