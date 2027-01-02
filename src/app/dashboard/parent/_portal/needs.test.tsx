// @vitest-environment jsdom
// What a parent is told on the first look: the line for each thing that needs them, a class they already
// said will be missed, a request still waiting, and a word before an old link is cancelled.
import { STUDENT_INVITE_LIMITS } from "@/lib/parent/student-invite-model";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";
import type { ChildView, ParentView } from "@/lib/parent/view";

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useUser: () => ({ user: null }), useClerk: () => ({}) }));
vi.mock("@/lib/account/you-actions", () => ({
  actionYou: vi.fn(async () => ({ ok: false })),
  actionSaveYourName: vi.fn(),
}));
vi.mock("@/lib/accountWindow", () => ({ openAccountWindow: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
vi.mock("../actions", () => ({ openBillingAction: vi.fn() }));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({
  useSignOut: () => ({ signOut: () => {}, leaving: false }),
}));
const make = vi.hoisted(() => vi.fn(async () => ({ ok: false as const, error: "no" })));
vi.mock("@/app/dashboard/parent/invite-actions", () => ({ makeStudentInviteAction: make }));
const details = vi.hoisted(() => vi.fn(() => new Promise(() => {})));
vi.mock("@/lib/portal/billing-actions", () => ({ actionBillingDetails: details }));

import { Account } from "./Account";
import { attentionOf } from "./attention";
import { Ctx, type ParentPortal } from "./context";
import { LinkFirst } from "./LinkFirst";
import { toldMissing } from "./Schedule";
import { SendLink } from "./SendLink";

const base = sampleView("private", undefined);
const show = (ui: React.ReactNode, over: Partial<ParentView> = {}) => {
  const data = { ...base, ...over };
  const value: ParentPortal = {
    data,
    child: data.child,
    rail: true,
    still: true,
    dark: true,
    setDark: () => {},
    go: () => {},
    ask: () => {},
    say: () => {},
    refresh: () => {},
  };
  return render(<Ctx.Provider value={value}>{ui}</Ctx.Provider>);
};
const kid = (over: Partial<ChildView>): ChildView => ({ ...base.child!, thread: [], ...over });
afterEach(() => (cleanup(), vi.clearAllMocks()));

describe("Home's one line", () => {
  const says = (over: Partial<ChildView>) => attentionOf(kid(over))?.say;
  const hours = (left: number) => ({ total: 10, used: 10 - left, booked: 0, left });
  it("says when Private hours are nearly gone, and nothing while there are enough", () => {
    expect(says({ private: true, hours: hours(0) })).toBe("No hours left to book");
    expect(says({ private: true, hours: hours(1) })).toBe("1 hour left to book");
    expect(says({ private: true, hours: hours(3) }) ?? "").not.toMatch(/left to book/);
  });
  it("names a paid seat whose link is still to be sent, and nothing once the student has it", () => {
    const calm = kid({ private: false, guaranteed: false, start: null, letters: [] });
    const seat = { name: "Zane", path: "/reserve/claim?r=t" };
    expect(attentionOf(calm, [seat])).toMatchObject({
      say: "Zane's seat waits for them",
      to: "account",
    });
    expect(attentionOf(calm, [seat, seat])?.say).toBe("2 seats wait for their students");
    expect(attentionOf(calm, [{ ...seat, path: null }])).toBeNull();
  });
  it("gives the last day to make up a weekly test, and then says the guarantee has ended", () => {
    const quiet = { letters: [], hours: null, guaranteed: true, start: "in" as const };
    const test = { key: "tests" as const, name: "Weekly tests", value: "2 of 3", count: 2 };
    const missed = "No full-length test was completed for the week of January 18.";
    const warn = {
      ...test,
      state: "warn" as const,
      say: missed,
      makeUp: { by: "2027-01-31", tests: 2 },
    };
    const open = { state: "attention" as const, requirements: [warn], missing: [missed] };
    expect(says({ ...quiet, promise: open })).toBe(
      "A missed weekly test must be made up by January 31."
    );
    const lost = { ...test, state: "missed" as const, say: missed };
    const ended = { state: "lost" as const, requirements: [lost], missing: [missed] };
    expect(says({ ...quiet, promise: ended })).toBe("The score guarantee has ended.");
  });
  it("says who wrote: the tutor by name, and the team as Karman support", () => {
    const letter = (from: "parent" | "tutor", kind: "message" | "status" = "message") => ({
      id: from,
      from,
      who: "Elena",
      kind,
      sessionStartsAt: null,
      body: "Hi",
      at: "2026-12-01T10:00:00Z",
      readAt: null,
    });
    const team = {
      id: "t",
      from: "staff" as const,
      authorName: "Zak",
      kind: "message" as const,
      sessionStartsAt: null,
      body: "Hi",
      status: "handled" as const,
      createdAt: "2026-12-01T10:00:00Z",
      readAt: null,
    };
    expect(says({ thread: [team] })).toBe("Karman support wrote back");
    expect(says({ letters: [letter("parent"), letter("tutor")] })).toBe("Elena wrote back");
    expect(says({ letters: [letter("tutor")] })).toBe("Elena wrote to you");
    expect(says({ letters: [letter("parent"), letter("tutor", "status")] })).toBe(
      "Elena wrote to you"
    );
  });
  it("puts a failed payment before everything else, for the one who pays", () => {
    const billing = { status: "past_due", renewing: true, canManage: true, payments: [] };
    const both = { billing, private: true, hours: hours(0) };
    expect(attentionOf(kid(both))).toMatchObject({ act: "Change card", to: "account" });
    expect(says({ ...both, billing: { ...billing, canManage: false } })).toMatch(/left to book/);
  });
  it("says the Cohort is paused, to a parent who does not pay too", () => {
    const billing = { status: null, renewing: false, canManage: false, payments: [] };
    expect(says({ paused: true, billing })).toBe("The Cohort is paused");
  });
});

it("knows a class already said to be missed, until the class moves", () => {
  const said = [
    { from: "parent", kind: "miss_class", sessionStartsAt: "2027-01-05T23:00:00+00:00" },
  ] as const;
  expect(toldMissing(said, { startsAt: "2027-01-05T23:00:00.000Z" })).toBe(true);
  expect(toldMissing(said, { startsAt: "2027-01-06T23:00:00.000Z" })).toBe(false);
});

describe("Account", () => {
  const pay = "/join/pay?t=x";
  const failing = { status: "past_due", renewing: true, canManage: true, payments: [] };
  it("never flashes Free or Get Pro while a failed payment's rows are on the way", () => {
    show(<Account />, {
      child: kid({ planId: "free", planName: "Free", pay: null, billing: failing }),
    });
    expect(screen.getByText("Payment due")).toBeInTheDocument();
    expect(screen.queryByText("Free")).toBeNull();
    expect(screen.queryByText(/^Get /)).toBeNull();
  });
  it("tells a parent who isn't the payer why no payments show, and how the payer opens them", () => {
    const pro = { planId: "pro", planName: "Pro", pay: null } as const;
    const theirs = { ...failing, status: "active", canManage: false };
    show(<Account />, { child: kid({ ...pro, billing: theirs }) });
    expect(screen.getByText(/show only to the person who paid/)).toBeInTheDocument();
    cleanup();
    show(<Account />, { child: kid({ ...pro, billing: { ...theirs, renewing: false } }) });
    expect(screen.queryByText(/show only to the person who paid/)).toBeNull();
  });
  it("offers Pro again once a plan has ended, and reads no billing rows for it", () => {
    const billing = { ...failing, status: "canceled", renewing: false };
    show(<Account />, { child: kid({ planId: "free", planName: "Free", pay, billing }) });
    expect(screen.getByText(/^Get /)).toBeInTheDocument();
    expect(details).not.toHaveBeenCalled();
  });
  it("tutoring bought after Pro ended is Active, not Canceled", () => {
    const billing = { ...failing, status: "canceled", renewing: false };
    show(<Account />, {
      child: kid({ planId: "private-10", planName: "Private 10", pay: null, billing }),
    });
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.queryByText("Canceled")).toBeNull();
  });
  it("shows a paused Cohort by name, with the way to pay", () => {
    const billing = { status: null, renewing: false, canManage: true, payments: [] };
    show(<Account />, {
      child: kid({ planId: "free", planName: "Cohort", paused: true, pay: null, billing }),
    });
    expect(screen.getByText("Paused")).toBeInTheDocument();
    expect(screen.getByText(/Open Card and invoices to pay it/)).toBeInTheDocument();
  });
});

describe("links to a student", () => {
  const link = (n: number) => ({
    id: String(n),
    status: "waiting" as const,
    createdAt: "2026-12-01T00:00:00Z",
    label: null,
  });
  const named = async (name: string) => {
    const send = () => screen.getByRole("button", { name: "Send invitation link" });
    fireEvent.click(send());
    fireEvent.change(screen.getByLabelText("Your student's first name"), {
      target: { value: name },
    });
    await act(async () => void fireEvent.click(send()));
  };
  it("asks who it is for, and says when a new one cancels the oldest", async () => {
    show(<SendLink className="" />, {
      invites: Array.from({ length: STUDENT_INVITE_LIMITS.open }, (_, n) => link(n)),
    });
    await named("  ");
    expect(screen.getByText(/A new request cancels the oldest/)).toBeInTheDocument();
    expect(make).not.toHaveBeenCalled();
    cleanup();
    show(<SendLink className="" />, { invites: [link(1), link(2)] });
    await named("Maya");
    expect(screen.queryByText(/cancels the oldest/)).toBeNull();
    expect(make).toHaveBeenCalledWith("Maya");
  });
  it("says a request is waiting on the student", () => {
    show(<LinkFirst />, {
      child: null,
      children: [],
      seats: [],
      waiting: [{ id: "c1", studentFirstName: "Luc", sentAt: "2027-01-09T00:00:00Z" }],
    });
    expect(screen.getByText(/Waiting for Luc/)).toBeInTheDocument();
  });
});
