// @vitest-environment jsdom
// Small gaps of the parent portal: a class missed needs no note (G3), more than twelve sessions (G4), nothing promised
// after the last class (G5), a missed session only where there are sessions (G11), and a bill that did not load is
// never called Free (G14).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";
import { NO_NOTE, sendMessageInput } from "@/lib/parent/messages-model";
import { childLabels, type ChildView, type ParentView } from "@/lib/parent/view";

const took = vi.hoisted(() => vi.fn(async (_id: string) => ({ ok: true, text: "Taken back" })));
const asked = vi.hoisted(() => ({ search: "" }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(asked.search),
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
  cancelClaimAction: took,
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
  what: React.ReactNode,
  view: Partial<ParentView> = {}
) => {
  const data = { ...sampleView(plan, undefined), ...view };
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

it("says who can't make it, on the button and on the pop-up, and to what", () => {
  const five = new Date();
  five.setDate(five.getDate() + 1);
  five.setHours(17, 0, 0, 0);
  const upcoming = [
    {
      ...classOf(1),
      id: "a",
      startsAt: five.toISOString(),
      endsAt: new Date(five.getTime() + 3_600_000).toISOString(),
    },
  ];
  page("cohort", { firstName: "Maya", upcoming }, <Schedule />);
  expect(screen.getByRole("button", { name: "Maya can’t make it" })).toBeInTheDocument();
  cleanup();
  page(
    "cohort",
    { firstName: "Maya", upcoming },
    <Sheet ask={{ kind: "miss_class", sessionId: "a" }} onClose={() => {}} />
  );
  expect(screen.getByText("Maya can’t make it tomorrow at 5:00 PM")).toBeInTheDocument();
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

it("cancels a request, says who declined, and names each one with the moment it was sent", async () => {
  const sent = (id: string, label: string | null, createdAt: string) => ({
    id,
    status: "waiting" as const,
    createdAt,
    label,
  });
  page("usual", {}, <Account />, {
    waiting: [{ id: "claim-1", studentFirstName: "Theo", sentAt: "2027-01-06T00:00:00Z" }],
    refused: [
      { id: "r1", name: "Ines" },
      { id: "r2", name: null },
    ],
    invites: [sent("a", "Noah", "2026-12-30T16:12:00Z"), sent("b", null, "2026-12-30T20:40:00Z")],
  });
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]));
  expect(took).toHaveBeenCalledWith("claim-1");
  expect(screen.getByRole("button", { name: "Remind Theo" })).toBeInTheDocument();
  expect(screen.getByText("Ines declined your request")).toBeInTheDocument();
  expect(screen.getByText("Your student declined your request")).toBeInTheDocument();
  expect(screen.getByText("Noah")).toBeInTheDocument();
  const when = screen.getAllByText(/^Request sent (December|January) \d+ at \d+:\d\d [AP]M$/);
  expect(new Set(when.map((e) => e.textContent)).size).toBe(3);
  expect(screen.queryByText(/Works until|\blink sent/i)).toBeNull();
});

it("sends the student the page to invite another parent on (G10)", async () => {
  const writeText = vi.fn(async (_: string) => {});
  vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });
  page("cohort", {}, <Account />);
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: /^Ask / })));
  expect(writeText.mock.calls[0][0]).toMatch(/invite another parent.*page=account&folder=people$/);
  vi.unstubAllGlobals();
  cleanup();
  page("usual", { planId: "free" }, <Account />);
  expect(screen.queryByRole("button", { name: /^Ask / })).toBeNull();
});

it("numbers two children with the same whole name (G154)", () => {
  const kid = (id: string, firstName: string, name: string) => ({ id, firstName, name });
  const said = (...all: ReturnType<typeof kid>[]) => [...childLabels(all).values()];
  expect(said(kid("1", "Maya", "Maya Lee"), kid("2", "Ben", "Ben Lee"))).toEqual(["Maya", "Ben"]);
  expect(said(kid("1", "Maya", "Maya Lee"), kid("2", "Maya", "Maya Ruiz"))).toEqual([
    "Maya Lee",
    "Maya Ruiz",
  ]);
  expect(said(kid("1", "Maya", "Maya Lee"), kid("2", "Maya", "Maya Lee"))).toEqual([
    "Maya Lee 1",
    "Maya Lee 2",
  ]);
});

it("shows nothing to buy for a child whose school gives them Pro", () => {
  const school = {
    ...{ planId: "practice" as const, planName: "Pro", pay: null, guaranteed: false },
    billing: { status: null, renewing: false, canManage: false, payments: [] },
  };
  const kids = (...hours: ParentView["children"][number]["hours"][]) =>
    hours.map((h, i) => ({
      ...sampleView("usual", undefined).children[0],
      hours: h,
      ...(i ? { id: "b", name: "Theo" } : {}),
    }));
  page("usual", school, <Account />, { children: kids("asked") });
  expect(screen.getAllByText("Pro").length).toBeGreaterThan(0);
  expect(screen.queryByRole("link", { name: /^(Get|Buy)/ })).toBeNull();
  expect(screen.queryByText(/\$/)).toBeNull();
  cleanup();
  // the same child, the school's time over
  page("usual", { ...school, planId: "free", planName: "Free", pay: "/join/pay/x" }, <Account />, {
    children: kids("open"),
  });
  expect(screen.getAllByRole("link", { name: /^(Get|Buy)/ }).length).toBe(3);
  cleanup();
  // a parent who chose hours on the website still says which child they are for
  asked.search = "buy=private-10";
  page("usual", school, <Account />, { children: kids("asked", "open") });
  asked.search = "";
  expect(screen.getAllByRole("link", { name: "Choose" })).toHaveLength(2);
  expect(screen.queryByRole("link", { name: "Buy" })).toBeNull();
});

it("shows the sessions with an outside tutor, with nothing to move, cancel or book", () => {
  const own = { ...classOf(1), id: "own", kind: "1:1" as const, own: true as const, with: "Afton" };
  const startsAt = new Date(Date.now() + 86_400_000).toISOString();
  const next = { ...own, startsAt, endsAt: new Date(Date.now() + 90_000_000).toISOString() };
  page("usual", { upcoming: [next], past: [own] }, <Schedule />);
  expect(screen.getByText("1:1 session with Afton")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Past" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  for (const name of ["Move", "Cancel", "Book"])
    expect(screen.queryByRole("button", { name })).toBeNull();
});
