// @vitest-environment jsdom
// Chat while its first read is on its way. It used to stand as an empty sliver of glass, and for good in a
// browser that never loads the sign-in script (an ad blocker): the read waited for a script that never came.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Chat from "./Chat";
import { connectLive } from "./chatLive";
import { chat } from "./chatStore";
import { CLERK_WAIT_MS, forgetClerkWait } from "./play/useClerkWho";

vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: false, userId: undefined }) }));
vi.mock("./chatLive", () => ({ connectLive: vi.fn(async () => () => {}) }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));

beforeEach(() => {
  vi.useFakeTimers();
  forgetClerkWait();
  chat.empty();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shows a placeholder, then reads the chats even when the sign-in script never loads", async () => {
  render(<Chat rail alone={false} onTrail={() => {}} />);
  expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  expect(connectLive).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(CLERK_WAIT_MS);
  });
  expect(connectLive).toHaveBeenCalledTimes(1);
  expect(screen.getByText("No chats yet")).toBeTruthy();
});
