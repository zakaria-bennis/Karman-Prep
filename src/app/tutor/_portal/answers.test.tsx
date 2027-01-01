// @vitest-environment jsdom
// The sweep's three answered questions (2026-12-09): Message opens that student's chat (StudentPage,
// covered with Chat in ChatOpenWith.test.tsx), a held class with nobody in it says so on Attendance,
// and an affiliate tutor with no plan can start one from Code.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

const calls = vi.hoisted(() => ({ classView: vi.fn() }));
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
vi.mock("./teach-actions", () => ({ actionSaveAttendance: vi.fn() }));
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
  it("says so, in the Students panel's words", async () => {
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
          { id: "s1", start: "2026-12-01T16:00:00Z", end: "2026-12-01T17:00:00Z", marks: {} },
        ],
      },
    });
    render(<ClassPage cohortId="c1" onGo={() => {}} />);
    const held = await screen.findByRole("region", { name: "Attendance" });
    expect(within(held).getByText("Nobody in this class yet")).toBeInTheDocument();
    // with nobody to mark, there is nothing to take
    expect(within(held).queryByRole("button")).not.toBeInTheDocument();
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
