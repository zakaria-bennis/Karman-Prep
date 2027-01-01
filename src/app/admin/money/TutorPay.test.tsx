// @vitest-environment jsdom
// The classes that are over and not in pay stand on Tutor pay with the reason. Invented rows.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ unpaid: [] as unknown[] | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-pay/load", () => ({
  loadTutorPay: async () => ({
    needsApproval: true,
    tutors: [],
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
      why: "No attendance taken",
    },
  ];
  await page();
  expect(screen.getByText("Classes not in pay")).toBeInTheDocument();
  expect(screen.getByText("March")).toBeInTheDocument();
  expect(screen.getByText("No attendance taken")).toBeInTheDocument();
  expect(screen.queryByText(/Classes are not in pay yet/)).toBeNull();
});

it("says so when they could not be read, and nothing when there are none", async () => {
  h.unpaid = null;
  const { unmount } = await page();
  expect(screen.getByText(/could not be read/)).toBeInTheDocument();
  unmount();
  h.unpaid = [];
  await page();
  expect(screen.queryByText("Classes not in pay")).toBeNull();
});
