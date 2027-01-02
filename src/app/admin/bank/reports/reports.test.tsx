// @vitest-environment jsdom
// "Dealt with" on the Reports page waits a moment with Undo, is saved once, and is said out loud when the row goes.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ deal: vi.fn(), flag: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("./actions", () => ({ dealWithReport: m.deal }));
vi.mock("../actions", () => ({ resolveFlag: m.flag }));
vi.mock("../QuestionHere", () => ({ default: () => <p>The question</p> }));
// the row's slide away, without its time
vi.mock("@/app/dashboard/student/_portal/homeworkMotion", async (actual) => ({
  ...(await actual<object>()),
  finish: (_: unknown, then: () => void) => then(),
}));
import { HOLD_MS } from "../../_portal/held";
import ReportList from "./ReportList";

const list = [
  { id: "r1", questionId: "q1", title: "First question", who: "Ada Example", when: "Dec 3" },
  { id: "r2", questionId: "q2", title: "Second question", who: "Ben Example", when: "Dec 2" },
];
const open = () => fireEvent.click(screen.getByRole("button", { name: /^First question/ }));
const press = () => fireEvent.click(screen.getByRole("button", { name: "Dealt with" }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  m.deal.mockResolvedValue({ ok: true, message: "" });
  m.flag.mockResolvedValue({ ok: true, flags: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("waits with Undo, and Undo saves nothing", async () => {
  render(<ReportList kind="student" list={list} />);
  open();
  press();
  expect(m.deal).not.toHaveBeenCalled();
  await act(async () => void vi.advanceTimersByTime(1000));
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await act(async () => void (await vi.advanceTimersByTimeAsync(HOLD_MS * 2)));
  expect(m.deal).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Dealt with" })).toBeTruthy();
});

it("saves once, takes the row away and says so in a line that was there before", async () => {
  render(<ReportList kind="student" list={list} />);
  const line = screen.getByRole("status");
  open();
  press();
  await act(async () => void (await vi.advanceTimersByTimeAsync(HOLD_MS + 2000)));
  expect(m.deal.mock.calls).toEqual([[{ reportId: "r1" }]]);
  expect(line).toHaveTextContent("Dealt with. It is off this list.");
  expect(line.isConnected).toBe(true);
  expect(screen.queryByText("First question")).toBeNull();
});

it("a flag from an import closes the flag, not a student's report", async () => {
  render(<ReportList kind="import" list={list} />);
  open();
  press();
  await act(async () => void (await vi.advanceTimersByTimeAsync(HOLD_MS + 2000)));
  expect(m.flag.mock.calls).toEqual([[{ flagId: "r1", questionId: "q1" }]]);
  expect(m.deal).not.toHaveBeenCalled();
});

it("a flag among the generated ones closes the flag, and is not called hidden", async () => {
  render(<ReportList kind="generated" list={[{ ...list[0], kind: "import" }, list[1]]} />);
  expect(screen.getAllByText("Hidden")).toHaveLength(1);
  open();
  press();
  await act(async () => void (await vi.advanceTimersByTimeAsync(HOLD_MS + 2000)));
  expect(m.flag.mock.calls).toEqual([[{ flagId: "r1", questionId: "q1" }]]);
});
