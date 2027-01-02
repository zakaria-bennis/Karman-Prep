// @vitest-environment jsdom
// Adding a workshop: what he typed outlives its window, somebody has to teach it, and a day of another year says so.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({
  addWorkshop: m.add,
  callOffWorkshop: vi.fn(),
  saveRecording: vi.fn(),
  saveWorkshop: vi.fn(),
}));
import Workshops from "./Workshops";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const topic = () => screen.getByLabelText<HTMLInputElement>("Topic");
const draw = (over: Partial<Parameters<typeof Workshops>[0]> = {}) =>
  render(
    <Workshops ahead={[]} past={[]} hosts={[{ id: "t", name: "Tia West" }]} soon={0} {...over} />
  );
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(cleanup);

it("keeps what he typed when the window closes, and starts over once it is added", async () => {
  draw();
  press("Add one");
  fireEvent.change(topic(), { target: { value: "Commas" } });
  fireEvent.change(screen.getByLabelText("Day"), { target: { value: "2099-02-02" } });
  fireEvent.change(screen.getByLabelText(/^Taught by/), { target: { value: "t" } });
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  press("Add one");
  expect(topic().value).toBe("Commas");
  m.add.mockResolvedValue({ ok: true, message: "Added for Mon, Feb 2, 2099." });
  press("Add it");
  await screen.findByText("Added for Mon, Feb 2, 2099.");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  press("Add one");
  expect(topic().value).toBe("");
});

it("keeps what he typed when he leaves the page and comes back", () => {
  draw();
  press("Add one");
  fireEvent.change(topic(), { target: { value: "Commas" } });
  cleanup();
  draw();
  press("Add one");
  expect(topic().value).toBe("Commas");
});

it("says that somebody must be picked, and offers nobody as no choice", () => {
  draw();
  press("Add one");
  const host = screen.getByLabelText<HTMLSelectElement>(/^Taught by/);
  expect([...host.options].map((o) => [o.text, o.disabled])).toEqual([
    ["Pick who teaches it", true],
    ["Tia West", false],
  ]);
  expect(screen.getByText(/^Somebody must be picked/)).toBeTruthy();
  fireEvent.change(host, { target: { value: "t" } });
  expect(screen.queryByText(/^Somebody must be picked/)).toBeNull();
});

const workshop = {
  id: "w1",
  key: null,
  title: "Commas",
  hostName: null,
  hostId: null,
  joinUrl: null,
  recordingUrl: null,
  startsAt: "2099-02-02T23:00:00Z",
  endsAt: "2099-02-03T00:00:00Z",
  cancelled: false,
  people: [],
};

it("says the year of a day in another one, and how many the menu counts", () => {
  draw({ ahead: [workshop], soon: 2 });
  expect(screen.getByText(/^Monday, February 2, 2099/)).toBeTruthy();
  expect(screen.getByText(/^Mon, Feb 2, 2099, 5:00 PM/)).toBeTruthy();
  expect(screen.getByText("2 in the next two weeks still need a teacher or a link.")).toBeTruthy();
});
