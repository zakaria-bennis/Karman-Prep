// @vitest-environment jsdom
// Letting a held message through waits a moment with Undo, and lifting a pause is said once its row has gone.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ let: vi.fn(), keep: vi.fn(), lift: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({
  letThrough: m.let,
  keepOut: m.keep,
  liftChatPause: m.lift,
  warnSender: vi.fn(),
  aboutSender: async () => null,
}));
vi.mock("@/app/dashboard/student/_portal/homeworkMotion", async (actual) => ({
  ...(await actual<object>()),
  finish: (_: unknown, then: () => void) => then(),
}));
import { HOLD_MS } from "../_portal/held";
import { HeldList, PausedList } from "./Held";

type Message = Parameters<typeof HeldList>[0]["list"][number];
type Paused = Parameters<typeof PausedList>[0]["paused"][number];
const message = {
  id: "m1",
  kind: "class",
  said: "See you there",
  question: null,
  pictures: [],
  why: null,
  to: "A class",
  at: "2027-01-01T12:00:00Z",
  sender: { id: "u1", name: "Ada Example", warnings: 0 },
} as unknown as Message;
const paused = {
  userUuid: "u1",
  name: "Ada Example",
  reason: "content",
  pausedAt: "2027-01-01T12:00:00Z",
  tutor: null,
} as unknown as Paused;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  for (const f of Object.values(m)) f.mockResolvedValue({ ok: true, message: "Done." });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

it("saves nothing until the moment is over, and nothing at all after Undo", async () => {
  render(<HeldList list={[message]} kept={false} searched={false} />);
  fireEvent.click(screen.getByRole("button", { name: /^See you there/ }));
  fireEvent.click(screen.getByRole("button", { name: "Let it through" }));
  await wait(1000);
  expect(m.let).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await wait(HOLD_MS * 2);
  expect(m.let).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep it out" }));
  await wait(HOLD_MS + 500);
  expect(m.keep.mock.calls).toEqual([[{ kind: "class", id: "m1" }]]);
});

it("says that a pause was lifted, also when it was the last one", async () => {
  const { rerender } = render(<PausedList paused={[paused]} />);
  const line = screen.getByRole("status");
  fireEvent.click(screen.getByRole("button", { name: /^Ada Example/ }));
  fireEvent.click(screen.getByRole("button", { name: "Lift the pause" }));
  await wait(50);
  rerender(<PausedList paused={[]} />);
  expect(line).toHaveTextContent("Ada Example can chat again.");
  expect(line.isConnected).toBe(true);
  expect(screen.queryByText("Chat paused")).toBeNull();
});
