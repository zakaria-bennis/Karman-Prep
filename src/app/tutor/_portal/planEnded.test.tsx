// @vitest-environment jsdom
// An outside tutor's plan that is canceled or over (gaps G18, G19, G162): Code says the last day instead of
// "Renews", Today says the plan is off instead of "Nothing waiting", and Add a session says it before
// anything is filled in.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const on = {
  code: "ABCD",
  used: 1,
  limit: 40,
  active: true,
  status: "active" as string | null,
  renews: "2027-06-15T12:00:00Z",
  ends: null as string | null,
};
const maya = { id: "u1", clerkId: "c1", first: "Maya", name: "Maya Test", testDate: null };
const tutor = vi.hoisted(() => ({
  kind: "affiliate",
  readOnly: false,
  students: [] as unknown[],
  sessions: [] as unknown[],
  flags: [] as unknown[],
  classes: [] as unknown[],
  unread: [] as unknown[],
  chatMarks: [] as unknown[],
  setup: null,
  seats: null as unknown,
}));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../affiliate-actions", () => ({
  openBillingPortalAction: vi.fn(async () => ({ ok: false, error: "Not now." })),
  regenerateCodeAction: vi.fn(),
  removeStudentAction: vi.fn(),
}));
vi.mock("./connection-actions", () => ({
  actionCheckConnections: vi.fn(async () => ({ ok: false })),
  actionAppleLink: vi.fn(),
}));
vi.mock("./teach-actions", () => ({ actionSaveAttendance: vi.fn(), actionKeepPro: vi.fn() }));
vi.mock("./pause-actions", () => ({ actionSeeWarning: vi.fn() }));
vi.mock("./own-session-actions", () => ({
  actionAddOwnSession: vi.fn(),
  actionOwnSessionFits: vi.fn(async () => null),
  actionCancelOwnSession: vi.fn(),
  actionOwnMails: vi.fn(async () => ({ ok: false, error: "" })),
}));
vi.mock("./NextBanner", () => ({ NextBanner: () => null }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => tutor,
  useStudentById: () => () => undefined,
}));

import { openBillingPortalAction } from "../affiliate-actions";
import Code from "./Code";
import { AddSession } from "./OwnSession";
import Today from "./Today";

const OFF = { ...on, active: false, status: "canceled" };

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never;
  tutor.students = [maya];
  tutor.seats = on;
});
afterEach(cleanup);

describe("the plan's line on Code", () => {
  const line = (seats: object) => {
    tutor.seats = { ...on, ...seats };
    render(<Code onGo={() => {}} />);
  };
  it("says when it renews while it does", () => {
    line({});
    expect(screen.getByText(/^Renews .*Jun.* 15\.$/)).toBeInTheDocument();
  });
  it.each(["active", "trialing"])("canceled while %s: its last day, never Renews", (status) => {
    line({ status, ends: "2027-06-20T12:00:00Z" });
    expect(
      screen.getByText(/^Canceled\. Your plan and your students' Pro stay on until .*Jun.* 20\.$/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Renews|Free trial/)).toBeNull();
  });
  it("over: ended, even with a last day kept", () => {
    line({ ...OFF, ends: "2026-12-01T12:00:00Z" });
    expect(screen.getByText(/^The plan has ended\./)).toBeInTheDocument();
  });
});

describe("Today with the plan off", () => {
  it.each([
    ["students", [maya]],
    ["no students", []],
  ])("with %s, says it is the plan and leads to Code", async (_, students) => {
    tutor.students = students;
    tutor.seats = OFF;
    const go = vi.fn();
    render(<Today onGo={go} />);
    expect(await screen.findByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
    expect(screen.queryByText("Nothing waiting")).toBeNull();
    expect(screen.queryByText("No students yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go to Code" }));
    expect(go).toHaveBeenCalledWith({ page: "code" });
  });
  it("says Nothing waiting while it is on", async () => {
    render(<Today onGo={() => {}} />);
    expect(await screen.findByText("Nothing waiting")).toBeInTheDocument();
  });
});

describe("a renewal that failed", () => {
  const failed = { ...on, status: "past_due", renews: new Date(Date.now() + 86_400_000) };
  it("Today says what stops and when, and opens the card's page", async () => {
    tutor.seats = { ...failed, renews: failed.renews.toISOString() };
    render(<Today onGo={() => {}} />);
    expect(await screen.findByText("Your last payment failed")).toBeInTheDocument();
    expect(
      screen.getByText("Update the card by tomorrow, or your plan and your students' Pro stop.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Nothing waiting")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Update the card" }));
    expect(openBillingPortalAction).toHaveBeenCalledOnce();
    expect(await screen.findByText("Not now.")).toBeInTheDocument();
  });
  it("Code says it as a problem, and its button is the card", () => {
    tutor.seats = { ...failed, renews: failed.renews.toISOString() };
    render(<Code onGo={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your last payment failed. Update the card by tomorrow, or your plan and your students' Pro stop."
    );
    expect(screen.getByRole("button", { name: "Update the card" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Billing" })).toBeNull();
  });
});

describe("Add a session", () => {
  const open = (go = vi.fn(), close = vi.fn()) => {
    render(<AddSession open students={[maya] as never} onGo={go} onClose={close} />);
    return { go, close };
  };
  it("with the plan off, says so before anything is filled in", () => {
    tutor.seats = OFF;
    const { go, close } = open();
    expect(screen.getByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
    expect(screen.queryByLabelText("Day")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add session" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go to Code" }));
    expect(close).toHaveBeenCalled();
    expect(go).toHaveBeenCalledWith({ page: "code" });
  });
  it("with it on, opens on the day and time", () => {
    open();
    expect(screen.getByLabelText("Day")).toBeInTheDocument();
  });
});
