// @vitest-environment jsdom
// The classes that are over and not in pay stand on Tutor pay with the reason. Invented rows.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ unpaid: [] as unknown[] | null, tutors: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-pay/load", () => ({
  loadTutorPay: async () => ({
    needsApproval: true,
    tutors: h.tutors,
    unpaid: h.unpaid,
    totals: { ready: 0, approved: 0, held: 0, sending: 0, paid: 0, waiting: 0 },
  }),
}));
vi.mock("./PayControls", () => ({
  ApprovalSetting: () => null,
  ApproveAll: () => null,
  RateEditor: () => null,
  SessionPay: () => null,
}));

import TutorPay from "./TutorPay";

const page = async () => render(await TutorPay({ now: 0 }));

it("lists a class with no pay, and why", async () => {
  h.unpaid = [
    {
      id: "s",
      name: "March",
      tutorId: "t",
      at: "2027-02-09T23:30:00Z",
      why: "Zoom hasn't shown it was held",
    },
  ];
  await page();
  expect(screen.getByText("Classes and workshops not in pay")).toBeInTheDocument();
  expect(screen.getByText("March")).toBeInTheDocument();
  expect(screen.getByText("Zoom hasn't shown it was held")).toBeInTheDocument();
  expect(screen.queryByText(/Classes are not in pay yet/)).toBeNull();
});

it("says beside a tutor on a school's staff that the site doesn't pay them", async () => {
  const totals = { ready: 0, approved: 40, held: 0, sending: 0, paid: 0, waiting: 0 };
  const one = { id: "a", name: "Ana", rate: 40, bank: false, school: true, totals, sessions: [] };
  h.unpaid = [];
  h.tutors = [one, { ...one, id: "b", name: "Ben", school: false }];
  await page();
  expect(screen.getAllByText("On a school's staff, so the site doesn't pay them.")).toHaveLength(1);
  // the bank is not what stops them
  expect(screen.getAllByText(/No bank set up yet/)).toHaveLength(1);
  h.tutors = [];
});

it("says on a class when nobody came, and beside one who is no longer a tutor that they can't pay out", async () => {
  const totals = { ready: 40, approved: 0, held: 0, sending: 0, paid: 0, waiting: 1 };
  const k = {
    id: "s",
    kind: "class",
    who: "March",
    at: "2027-02-09T23:30:00Z",
    hours: 1,
    amount: 40,
  };
  const day = { ...k, state: "ready", missed: false, nobody: true };
  h.unpaid = [];
  h.tutors = [
    {
      ...{ id: "a", name: "Ana", rate: 40, bank: true },
      school: false,
      left: true,
      totals,
      sessions: [day],
    },
  ];
  await page();
  expect(screen.getByText(/, 1 hour, nobody came$/)).toBeInTheDocument();
  expect(screen.getByText("Not a tutor here now, so they can't pay out.")).toBeInTheDocument();
  h.tutors = [];
});

it("shows the hourly rate by each amount, and by Approve all every rate it approves", async () => {
  const totals = { ready: 85, approved: 0, held: 0, sending: 0, paid: 30, waiting: 2 };
  const one = (id: string, rate: number, state: string) => ({
    ...{ id, kind: "private", who: `Of ${id}`, at: "2027-02-09T23:30:00Z", hours: 1 },
    ...{ amount: rate, rate, state, missed: false, nobody: false },
  });
  const sessions = [one("x", 45, "ready"), one("y", 40, "ready"), one("z", 30, "paid")];
  h.unpaid = [];
  h.tutors = [
    {
      ...{ id: "a", name: "Ana", rate: 45, bank: true },
      school: false,
      left: false,
      totals,
      sessions,
    },
  ];
  await page();
  for (const rate of ["$45 an hour", "$40 an hour", "$30 an hour"])
    expect(screen.getByText(rate)).toBeInTheDocument();
  expect(screen.getByText("At $40 and $45 an hour")).toBeInTheDocument();
  h.tutors = [];
});

it("says so when they could not be read, and nothing when there are none", async () => {
  h.unpaid = null;
  const { unmount } = await page();
  expect(screen.getByText(/could not be read/)).toBeInTheDocument();
  unmount();
  h.unpaid = [];
  await page();
  expect(screen.queryByText("Classes and workshops not in pay")).toBeNull();
});

it("lists a workshop with no pay by its topic, and why", async () => {
  h.unpaid = [
    {
      id: "w",
      name: "Workshop: Grammar",
      tutorId: "t",
      at: "2027-02-07T23:00:00Z",
      why: "Zoom hasn't shown it was held",
    },
  ];
  await page();
  expect(screen.getByText("Classes and workshops not in pay")).toBeInTheDocument();
  expect(screen.getByText("Workshop: Grammar")).toBeInTheDocument();
  expect(screen.getByText("Zoom hasn't shown it was held")).toBeInTheDocument();
});

it("says on held pay why the site held it", async () => {
  const totals = { ready: 0, approved: 0, held: 40, sending: 0, paid: 0, waiting: 0 };
  const held = {
    ...{ id: "s", kind: "private", who: "Sam", at: "2027-02-09T23:30:00Z", hours: 1, amount: 40 },
    ...{ state: "held", missed: false, nobody: false, heldFor: "canceled" },
  };
  h.unpaid = [];
  h.tutors = [
    {
      ...{ id: "a", name: "Ana", rate: 40, bank: true, school: false, left: false, totals },
      sessions: [held],
    },
  ];
  await page();
  expect(screen.getByText(/, 1 hour, canceled after its pay was made$/)).toBeInTheDocument();
  h.tutors = [];
});
