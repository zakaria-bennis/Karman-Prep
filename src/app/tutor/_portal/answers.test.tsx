// @vitest-environment jsdom
// The sweep's three answered questions (2026-12-09): Message opens that student's chat (StudentPage,
// covered with Chat in ChatOpenWith.test.tsx), a class held with nobody in it says so, and an affiliate tutor with no plan can start one from Code.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

const calls = vi.hoisted(() => ({ classView: vi.fn(), day: vi.fn() }));
const tutor = vi.hoisted(() => ({
  readOnly: false,
  students: [] as unknown[],
  classes: [] as unknown[],
  seats: null as unknown,
}));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("./actions", () => ({
  actionClassView: calls.classView,
  actionAssignClass: vi.fn(),
}));
vi.mock("../affiliate-actions", () => ({
  openBillingPortalAction: vi.fn(),
  regenerateCodeAction: vi.fn(),
  removeStudentAction: vi.fn(),
}));
vi.mock("./teach-actions", () => ({
  actionClassDay: calls.day,
}));
vi.mock("./plan-actions", () => ({ actionSavePlan: vi.fn() }));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => tutor,
}));

import ClassPage from "./ClassPage";
import Code from "./Code";

afterEach(cleanup);

describe("Attendance on a class's page", () => {
  const day = (on: string, over: object = {}) => ({
    id: on,
    start: `2026-${on}T16:00:00Z`,
    end: `2026-${on}T17:00:00Z`,
    ...{ stand: "held", marks: {}, asking: [], ...over },
  });
  it("says what is known of each class, and has nothing to take", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    const maya = { id: "m", clerkId: "c", name: "Maya Test", first: "Maya", week: 0, slip: null };
    const sessions = [
      day("11-03", { marks: { m: true, gone: false } }),
      day("11-10", { marks: { gone: true }, asking: ["m"] }),
      day("11-17", { stand: "checking" }),
      day("11-24", { stand: "not_held" }),
    ];
    const value = {
      ...{ id: "c1", name: "Saturday class", teach: [], work: [], plan: [], spread: null },
      members: [{ ...maya, needs: null, joinedAt: "2026-10-01T00:00:00Z" }],
      sessions,
    };
    calls.classView.mockResolvedValue({ ok: true, value });
    calls.day.mockResolvedValue({
      ok: true,
      value: { stand: "not_held", waits: false, tutor: null, members: [] },
    });
    render(<ClassPage cohortId="c1" onGo={() => {}} />);
    const held = await screen.findByRole("region", { name: "Attendance" });
    // whoever left the class since is counted, not forgotten
    expect(within(held).getByText("1 who left missed it")).toBeInTheDocument();
    // not "Everyone came" while somebody is being asked about
    expect(within(held).getByText("An admin is checking on Maya")).toBeInTheDocument();
    expect(within(held).getByText("An admin is checking this")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /take/i })).toBeNull();
    fireEvent.click(within(held).getByRole("button", { name: /: Not held$/ }));
    expect(await screen.findByText("Not held.")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("says a class held with nobody in it was", async () => {
    const value = {
      ...{ id: "c1", name: "Saturday class", teach: [], work: [], plan: [], spread: null },
      ...{ members: [], sessions: [day("11-24")] },
    };
    calls.classView.mockResolvedValue({ ok: true, value });
    render(<ClassPage cohortId="c1" onGo={() => {}} />);
    const held = await screen.findByRole("region", { name: "Attendance" });
    expect(within(held).getByText("Nobody was in it")).toBeInTheDocument();
  });
});

describe("Code for an affiliate tutor with no plan", () => {
  it("offers the tutor plan's checkout, the same link as /for-tutors", () => {
    tutor.seats = { code: null, used: 0, limit: 40, active: false, status: null, renews: null };
    render(<Code onGo={() => {}} />);
    expect(screen.getByRole("link", { name: "Start the Tutor affiliate plan" })).toHaveAttribute(
      "href",
      "/checkout/start?plan=tutor-affiliate"
    );
    expect(screen.queryByRole("button", { name: "Billing" })).not.toBeInTheDocument();
  });

  it("offers nothing, and says it didn't load, when the plan could not be read", () => {
    tutor.seats = {
      code: null,
      used: 0,
      limit: 0,
      active: false,
      status: null,
      renews: null,
      unread: true,
    };
    render(<Code onGo={() => {}} />);
    expect(
      screen.queryByRole("link", { name: "Start the Tutor affiliate plan" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText("No Tutor affiliate plan yet.")).not.toBeInTheDocument();
    expect(
      screen.getByText("This didn't load. Check the connection and try again.")
    ).toBeInTheDocument();
  });

  it("offers nothing to an admin viewing as the tutor", () => {
    tutor.seats = { code: null, used: 0, limit: 40, active: false, status: null, renews: null };
    tutor.readOnly = true;
    render(<Code onGo={() => {}} />);
    expect(
      screen.queryByRole("link", { name: "Start the Tutor affiliate plan" })
    ).not.toBeInTheDocument();
    tutor.readOnly = false;
  });

  it("keeps Billing for a tutor who has a plan", () => {
    tutor.seats = {
      code: "ABCD",
      used: 3,
      limit: 40,
      active: true,
      status: "active",
      renews: null,
    };
    render(<Code onGo={() => {}} />);
    expect(screen.getByRole("button", { name: "Billing" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Start the Tutor affiliate plan" })
    ).not.toBeInTheDocument();
  });
});
