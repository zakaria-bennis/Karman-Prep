// @vitest-environment jsdom
// An outside tutor whose plan isn't running: a student's page and Homework say it is the plan and lead to
// Code, never that the student isn't theirs.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const NOT_YOURS = "This student isn't one of yours.";
const seats = { code: "ABC", used: 1, limit: 40, active: false, status: null, renews: null };
const h = vi.hoisted(() => ({
  tutor: {
    kind: "affiliate",
    readOnly: false,
    seats: null as unknown,
    students: [] as unknown[],
    classes: [],
    sessions: [],
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/reserve/keep-checkout", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({}));
vi.mock("./actions", () => ({
  actionAssignView: vi.fn(async () => ({ ok: false, error: NOT_YOURS })),
  actionAssign: vi.fn(),
  actionAssignClass: vi.fn(),
}));
vi.mock("./askStudent", () => ({
  askStudent: vi.fn(async () => ({ ok: false, error: NOT_YOURS })),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../affiliate-actions", () => ({}));
vi.mock("./homework-actions", () => ({ actionGiveOffers: vi.fn() }));
vi.mock("./dishonesty-actions", () => ({
  actionDishonestyRoster: vi.fn(async () => ({ ok: true, value: [] })),
}));
vi.mock("./teach-actions", () => ({ actionSaveNote: vi.fn() }));
vi.mock("./plan-actions", () => ({ actionSavePlan: vi.fn() }));
vi.mock("./Dishonesty", () => ({ Dishonesty: () => null }));
vi.mock("./CodeStatus", () => ({ CodeStatus: () => null }));
vi.mock("./OwnSession", () => ({ AddSession: () => null }));
vi.mock("./useFindings", () => ({ useFindings: () => ({}) }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => h.tutor,
}));

import kit from "@/components/portal-kit/kit.module.css";
import Code from "./Code";
import Homework from "./Homework";
import OwnStatuses from "./OwnStatuses";
import StudentPage from "./StudentPage";
import Students from "./Students";

beforeEach(() => {
  h.tutor.kind = "affiliate";
  h.tutor.seats = seats;
  h.tutor.students = [
    { id: "u1", clerkId: "k1", name: "Ken Walker", track: "code", homework: "none" },
  ];
});
afterEach(cleanup);

describe("an outside tutor with no running plan", () => {
  it.each([
    ["a student's page", (go: () => void) => <StudentPage clerkId="k1" onGo={go} />],
    ["Homework", (go: () => void) => <Homework onGo={go} />],
    ["Statuses", (go: () => void) => <OwnStatuses open={null} onGo={go} />],
  ])("%s says it is the plan, and leads to Code", async (_, page) => {
    const go = vi.fn();
    render(page(go));
    expect(await screen.findByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
    expect(screen.queryByText(NOT_YOURS)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go to Code" }));
    expect(go).toHaveBeenCalledWith({ page: "code" });
  });

  it.each([
    ["Homework", () => <Homework onGo={() => {}} />],
    ["Statuses", () => <OwnStatuses open={null} onGo={() => {}} />],
  ])("%s offers nothing that would be refused, with or without students", (_, page) => {
    for (const students of [h.tutor.students, []]) {
      h.tutor.students = students;
      render(page());
      expect(screen.getByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
      expect(screen.queryByText(/No (statuses|students) yet/)).toBeNull();
      expect(screen.queryByRole("button", { name: /Add a session|Share your code/ })).toBeNull();
      cleanup();
    }
  });

  it("is not told so when the plan could not be read, or for a Karman tutor", async () => {
    h.tutor.seats = { ...seats, unread: true };
    const { unmount } = render(<StudentPage clerkId="k1" onGo={() => {}} />);
    expect(await screen.findByText(NOT_YOURS)).toBeInTheDocument();
    unmount();
    h.tutor.kind = "staff";
    h.tutor.seats = null;
    render(<StudentPage clerkId="k1" onGo={() => {}} />);
    expect(await screen.findByText(NOT_YOURS)).toBeInTheDocument();
  });
});

it("a student's page says it is loading while it is read", async () => {
  render(<StudentPage clerkId="k1" onGo={() => {}} />);
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  await screen.findByText("Your Tutor affiliate plan isn't active");
  expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
});

describe("Students with the plan off", () => {
  it("says it is the plan, and lists the names with nothing of their work", () => {
    render(<Students onGo={() => {}} />);
    expect(screen.getByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
    expect(screen.getByText("Ken Walker")).toBeInTheDocument();
    for (const word of [/question/, /homework/i, "No date", "Not started", "Predicted"])
      expect(screen.queryByText(word)).toBeNull();
  });
  it("with nobody on the code, doesn't ask to share a code that is off", () => {
    h.tutor.students = [];
    render(<Students onGo={() => {}} />);
    expect(screen.getByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share your code" })).toBeNull();
  });
});

it("removing a student says the coming sessions go too", () => {
  window.matchMedia ??= vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  render(<Code onGo={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Remove Ken Walker" }));
  expect(screen.getByText(/coming sessions together are canceled/)).toBeInTheDocument();
});

describe("Share link on Code", () => {
  const OFF = "Your code works again once your plan is active.";
  const FULL = "Your group is full. New students can't join until you remove one.";
  it.each([
    ["works and has room", { active: true, status: "active" }, "go", null],
    ["is full", { active: true, status: "active", used: 40 }, "quiet", FULL],
    ["is off", { status: "canceled" }, null, OFF],
  ])("for a code that %s", (_, more, look, line) => {
    h.tutor.seats = { ...seats, ...more };
    render(<Code onGo={() => {}} />);
    const share = screen.queryByRole("button", { name: "Share link" });
    expect(share?.className ?? null).toBe(look && kit[look]);
    for (const x of [OFF, FULL]) expect(!!screen.queryByText(x)).toBe(x === line);
  });
});

describe("the way back on Code", () => {
  it.each(["canceled", "incomplete_expired"])("a plan that is %s starts again", (status) => {
    h.tutor.seats = { ...seats, status };
    render(<Code onGo={() => {}} />);
    expect(screen.getByRole("link", { name: "Start the Tutor affiliate plan" })).toHaveAttribute(
      "href",
      "/checkout/start?plan=tutor-affiliate"
    );
    expect(screen.queryByRole("button", { name: "Billing" })).toBeNull();
  });
  it.each([
    ["active", "Billing"],
    ["paused", "Billing"],
    ["past_due", "Update the card"],
    ["unpaid", "Update the card"],
  ])("one that is %s has %s", (status, name) => {
    h.tutor.seats = { ...seats, status };
    render(<Code onGo={() => {}} />);
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Start the Tutor affiliate plan" })).toBeNull();
  });
});
