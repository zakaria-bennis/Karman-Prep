// @vitest-environment jsdom
// Session mode for a student who has missed nothing yet: the skills picked for the lesson are still named.
// Invented names only.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ plan: [] as { skill: string; why: string; covered: boolean }[] }));
vi.mock("./actions", () => ({ actionAnswerFlag: vi.fn() }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./usePlan", () => ({ usePlan: () => [h.plan, vi.fn(), null] }));
vi.mock("./TeachQuestion", () => ({ TeachQuestion: () => null }));
vi.mock("./TeachTools", () => ({
  ToolTray: () => null,
  ToolButtons: () => null,
  useTeachTools: () => ({ layout: "wide", calcOpen: false }),
}));
vi.mock("./useStudentView", () => ({
  useStudentView: () => [
    {
      state: "ready",
      view: {
        clerkId: "c1",
        first: "Ana",
        plan: h.plan,
        student: { sittings: [], days: 0 },
        examMisses: [],
        flagged: [],
        skills: [],
        brief: { queue: [] },
      },
    },
    vi.fn(),
  ],
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ sessions: [], readOnly: false }),
}));

import SessionMode from "./SessionMode";

beforeEach(() => {
  h.plan = [];
});
afterEach(cleanup);

it("names what was picked for the lesson, and not what is covered", () => {
  h.plan = [
    { skill: "Circle equations", why: "", covered: false },
    { skill: "Percentages", why: "", covered: true },
  ];
  render(<SessionMode clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
  expect(screen.getByText(/Next lesson: Circle equations\./)).toBeInTheDocument();
  expect(screen.queryByText(/Percentages/)).toBeNull();
  expect(screen.queryByText("Nothing to go through yet")).toBeNull();
});

it("says there is nothing yet when nothing was picked", () => {
  render(<SessionMode clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
  expect(screen.getByText("Nothing to go through yet")).toBeInTheDocument();
});
