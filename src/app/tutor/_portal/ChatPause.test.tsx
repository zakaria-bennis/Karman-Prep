// @vitest-environment jsdom
// The tutor's note on a paused student: drawn only when there is a pause, and one button to end it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  readOnly: false,
  see: vi.fn(),
  end: vi.fn(),
  done: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("./tutorData", () => ({ useTutor: () => ({ readOnly: h.readOnly }) }));
vi.mock("./pause-actions", () => ({ actionPause: h.see, actionEndPause: h.end }));
vi.mock("./doneToday", () => ({ markDone: h.done }));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => h.refresh }));
import { ChatPause } from "./ChatPause";

const AT = "2026-12-28T15:00:00.000Z";
const card = (over = {}) => ({
  ok: true,
  value: {
    first: "Maya",
    reason: "integrity",
    pausedAt: AT,
    began: { said: "the answer to 4 is B" },
    ...over,
  },
});
beforeEach(() => {
  h.readOnly = false;
  h.done.mockReset();
  h.refresh.mockReset();
  h.see.mockReset().mockResolvedValue(card());
  h.end.mockReset().mockResolvedValue({ ok: true, value: undefined });
});
afterEach(cleanup);

it("says why, what was written, and lets the student back in", async () => {
  render(<ChatPause clerkId="c1" />);
  await screen.findByText("Maya's chats with other students are paused");
  expect(
    screen.getByText("More than one message looked like passing answers.")
  ).toBeInTheDocument();
  expect(screen.getByText("the answer to 4 is B")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Let Maya back in" }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Maya can write to other students again."
  );
  expect(h.end).toHaveBeenCalledWith({ clerkId: "c1", pausedAt: AT });
  expect(screen.queryByRole("button")).toBeNull();
  // its line on Today is finished, and what Today reads is asked for again
  expect(h.done).toHaveBeenCalledWith({
    id: `paused c1 ${AT}`,
    kind: "paused",
    name: "Maya is back in the chats",
  });
  expect(h.refresh).toHaveBeenCalled();
});

it("keeps the note and says so when it did not save", async () => {
  h.end.mockRejectedValue(new Error("offline"));
  render(<ChatPause clerkId="c1" inChat />);
  fireEvent.click(await screen.findByRole("button"));
  expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Try again.");
  expect(screen.getByRole("button")).toBeEnabled();
  expect(h.done).not.toHaveBeenCalled();
});

it("shows no words of a private chat, and no button to an admin only viewing", async () => {
  h.readOnly = true;
  h.see.mockResolvedValue(card({ reason: "content", began: "private" }));
  render(<ChatPause clerkId="c1" />);
  await screen.findByText("A message looked sexual.");
  expect(
    screen.getByText("The last one was in a private chat, which only Karman's team can read.")
  ).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it.each([
  ["there is no pause", { ok: true, value: null }],
  ["it is not this tutor's student", { ok: false, error: "no" }],
])("draws nothing when %s", async (_, answer) => {
  h.see.mockResolvedValue(answer);
  const { container } = render(<ChatPause clerkId="c1" />);
  await waitFor(() => expect(h.see).toHaveBeenCalled());
  await Promise.resolve();
  expect(container).toBeEmptyDOMElement();
});
