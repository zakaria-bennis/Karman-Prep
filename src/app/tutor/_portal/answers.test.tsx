// @vitest-environment jsdom
// The sweep's three answered questions (2026-12-09): Message opens that student's chat (StudentPage,
// covered with Chat in ChatOpenWith.test.tsx), a class held with nobody in it can be said to be held,
// and an affiliate tutor with no plan can start one from Code.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const calls = vi.hoisted(() => ({ classView: vi.fn(), save: vi.fn(), day: vi.fn() }));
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
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./teach-actions", () => ({
  actionSaveAttendance: calls.save,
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

describe("Attendance for a class with nobody in it", () => {
  it("is said to be held in one press, and then asks nothing more", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    calls.day.mockResolvedValue({ ok: true, value: { members: [], marks: {}, held: false } });
    calls.save.mockResolvedValue({ ok: true });
    calls.classView.mockResolvedValue({
      ok: true,
      value: {
        id: "c1",
        name: "Saturday class",
        members: [],
        teach: [],
        work: [],
        plan: [],
        spread: null,
        sessions: [
          {
            id: "s1",
            start: "2026-12-01T16:00:00Z",
            end: "2026-12-01T17:00:00Z",
            held: false,
            marks: {},
          },
          {
            id: "s0",
            start: "2026-11-24T16:00:00Z",
            end: "2026-11-24T17:00:00Z",
            held: true,
            marks: {},
          },
          {
            id: "s9",
            start: "2026-11-17T16:00:00Z",
            end: "2026-11-17T17:00:00Z",
            held: true,
            marks: { gone: false },
          },
        ],
      },
    });
    render(<ClassPage cohortId="c1" onGo={() => {}} />);
    const held = await screen.findByRole("region", { name: "Attendance" });
    expect(within(held).getByText("Nobody was in it")).toBeInTheDocument();
    // whoever left the class since is counted, not forgotten
    expect(within(held).getByText("1 who left missed it")).toBeInTheDocument();
    fireEvent.click(within(held).getByRole("button", { name: /take attendance/ }));
    fireEvent.click(await screen.findByRole("button", { name: "The class was held" }));
    await waitFor(() =>
      expect(calls.save).toHaveBeenCalledWith({
        ...{ sessionId: "s1", missed: [], changed: [] },
        held: true,
      })
    );
    vi.unstubAllGlobals();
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
