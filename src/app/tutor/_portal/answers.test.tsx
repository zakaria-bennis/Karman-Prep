// @vitest-environment jsdom
// The sweep's three answered questions (2026-12-09): Message opens that student's chat (StudentPage,
// covered with Chat in ChatOpenWith.test.tsx), a held class with nobody in it says so on Attendance,
// and an affiliate tutor with no plan can start one from Code.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const calls = vi.hoisted(() => ({ classView: vi.fn() }));
const tutor = vi.hoisted(() => ({
  readOnly: false,
  students: [] as unknown[],
  seats: null as unknown,
}));
vi.mock("./actions", () => ({
  actionClassView: calls.classView,
  actionAssignClass: vi.fn(),
  actionMarkAttendance: vi.fn(),
}));
vi.mock("../affiliate-actions", () => ({
  openBillingPortalAction: vi.fn(),
  regenerateCodeAction: vi.fn(),
  removeStudentAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./ClassBrief", () => ({ ClassPlanView: () => null }));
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
  it("says so, in the Students tab's words", async () => {
    calls.classView.mockResolvedValue({
      ok: true,
      value: {
        id: "c1",
        name: "Saturday class",
        members: [],
        sessions: [
          { id: "s1", start: "2026-12-01T16:00:00Z", end: "2026-12-01T17:00:00Z", marks: {} },
        ],
      },
    });
    render(<ClassPage cohortId="c1" onGo={() => {}} />);
    fireEvent.click(await screen.findByRole("radio", { name: "Attendance" }));
    expect(screen.getByText("Nobody in this class yet")).toBeInTheDocument();
  });
});

describe("Code for an affiliate tutor with no plan", () => {
  it("offers the tutor plan's checkout, the same link as /for-tutors", () => {
    tutor.seats = { code: null, used: 0, limit: 40, active: false, status: null, renews: null };
    render(<Code />);
    expect(screen.getByRole("link", { name: "Start the tutor plan" })).toHaveAttribute(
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
    render(<Code />);
    expect(screen.queryByRole("link", { name: "Start the tutor plan" })).not.toBeInTheDocument();
    expect(screen.queryByText("No tutor plan yet.")).not.toBeInTheDocument();
    expect(
      screen.getByText("This didn't load. Check the connection and try again.")
    ).toBeInTheDocument();
  });

  it("offers nothing to an admin viewing as the tutor", () => {
    tutor.seats = { code: null, used: 0, limit: 40, active: false, status: null, renews: null };
    tutor.readOnly = true;
    render(<Code />);
    expect(screen.queryByRole("link", { name: "Start the tutor plan" })).not.toBeInTheDocument();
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
    render(<Code />);
    expect(screen.getByRole("button", { name: "Billing" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Start the tutor plan" })).not.toBeInTheDocument();
  });
});
