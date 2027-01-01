// @vitest-environment jsdom
// The button that says a workshop was held: once however it is pressed, by keyboard too, said aloud, and still there
// when it didn't save. Invented rows.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  held: vi.fn(),
  refresh: vi.fn(),
  rows: [] as unknown[],
  view: false,
}));
vi.mock("./workshop-actions", () => ({ actionWorkshopHeld: h.held }));
vi.mock("./payout-actions", () => ({ actionPayOut: vi.fn() }));
vi.mock("./AttendSheet", () => ({ AttendSheet: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    readOnly: h.view,
    setup: { calendar: true, payouts: true },
    pay: { rate: 40, rows: h.rows, payouts: [] },
  }),
}));

import { Said, useKeptFocus } from "./keptFocus";
import Pay from "./Pay";

const NAME = "The workshop was held. Workshop: Grammar";
const row = (over = {}) => ({
  ...{ id: "w1", bookingId: null, who: "Workshop: Grammar", start: "2027-02-07T23:00:00Z" },
  ...{ hours: 1, amount: null, step: "none", missed: false, sayHeld: true, ...over },
});
function Shell() {
  useKeptFocus();
  return (
    <div className="kp-shell">
      <Pay onGo={vi.fn()} />
      <Said />
    </div>
  );
}
const button = () => screen.getByRole("button", { name: NAME });

beforeEach(() => {
  vi.clearAllMocks();
  h.rows = [row()];
  h.view = false;
  h.held.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("is said once by two quick presses, aloud, and the row comes back with its pay", async () => {
  let answer = (_: unknown) => {};
  h.held.mockReturnValue(new Promise((go) => (answer = go)));
  const page = render(<Shell />);
  const b = button();
  act(() => b.focus());
  act(() => {
    b.click();
    b.click();
  });
  expect(h.held).toHaveBeenCalledTimes(1);
  expect(h.held).toHaveBeenCalledWith({ workshopId: "w1" });
  await act(async () => answer({ ok: true }));
  expect(screen.queryByRole("button", { name: NAME })).toBeNull();
  expect(screen.getByText("Saved. The workshop was held.").closest('[role="status"]')).toBeTruthy();
  expect(h.refresh).toHaveBeenCalledTimes(1);
  // the keyboard stays in the piece of the page it was in, not at the top
  await waitFor(() => expect(document.activeElement?.textContent).toBe("February"));
  h.rows = [row({ id: "s1", amount: 40, step: "waiting", sayHeld: undefined })];
  page.rerender(<Shell />);
  expect(screen.getByText("Workshop: Grammar").closest("li")?.textContent).toContain(
    "Waiting for approval$40"
  );
});

it("says it didn't save when offline, keeps the keyboard on the button, and can be pressed again", async () => {
  h.held.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  render(<Shell />);
  act(() => button().focus());
  fireEvent.click(button());
  expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Try again.");
  expect(h.refresh).not.toHaveBeenCalled();
  await waitFor(() => expect(document.activeElement).toBe(button()));
  fireEvent.click(button());
  expect(await screen.findByText("Saved")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("says why when the server refuses", async () => {
  h.held.mockResolvedValue({ ok: false, error: "That workshop isn't yours." });
  render(<Shell />);
  fireEvent.click(button());
  expect(await screen.findByRole("alert")).toHaveTextContent("That workshop isn't yours.");
});

it("can't be pressed by someone viewing as this tutor", () => {
  h.view = true;
  render(<Shell />);
  expect(button()).toBeDisabled();
});
