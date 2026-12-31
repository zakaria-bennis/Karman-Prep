// @vitest-environment jsdom
// The outside tutor's list of statuses says how each one went, and a missed session opens as one with no status.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./CodeStatus", () => ({ CodeStatus: () => <p>The form</p> }));
vi.mock("./Missed", () => ({ Missed: () => null }));
vi.mock("./OwnSession", () => ({ AddSession: () => null }));
vi.mock("./useStudentView", () => ({
  useStudentView: () => [{ state: "ready", view: {} }, vi.fn()],
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ sessions, students: [], readOnly: false, kind: "affiliate", seats: null }),
  useStudentById: () => () => ({ clerkId: "k", first: "Ken" }),
}));

import OwnStatuses from "./OwnStatuses";

const at = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const one = (id: string, who: string, more = {}) => ({
  id,
  kind: "own",
  who,
  studentId: id,
  start: at(3),
  end: at(2),
  status: "scheduled",
  noteSent: true,
  ...more,
});
const sessions = [
  one("a", "Ana Li", { byHand: "copy" }),
  one("b", "Ben Wu", { byHand: "mail" }),
  one("c", "Cy Roe", { byHand: null }),
  one("d", "Dee Poe", { noteSent: false, status: "no_show" }),
];
afterEach(cleanup);

it("says Sent only of one that Karman emailed", () => {
  render(<OwnStatuses open={null} onGo={vi.fn()} />);
  const row = (who: string) => screen.getByRole("button", { name: new RegExp(who) }).textContent;
  expect(row("Ana Li")).toMatch(/Copied$/);
  expect(row("Ben Wu")).toMatch(/Opened$/);
  expect(row("Cy Roe")).toMatch(/Sent$/);
});

it("offers no form for a session they missed", () => {
  render(<OwnStatuses open="d" onGo={vi.fn()} />);
  expect(screen.getByText("Ken didn't come")).toBeInTheDocument();
  expect(screen.queryByText("The form")).toBeNull();
});
