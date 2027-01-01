// @vitest-environment jsdom
// The mark on Chat's icon before Chat is opened, in a browser that never loads the sign-in script (an ad blocker):
// the student is signed in by the cookie, and what waits is counted all the same.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { chat } from "./chatStore";
import { CLERK_WAIT_MS, forgetClerkWait } from "./play/useClerkWho";
import { Unread, useChatPlan } from "./shellBits";

let clerk: { isLoaded: boolean; userId?: string | null };
vi.mock("@clerk/nextjs", () => ({ useAuth: () => clerk }));
const Page = () => {
  useChatPlan("cohort", true, true);
  return <Unread />;
};
beforeEach(() => {
  vi.useFakeTimers();
  forgetClerkWait();
  chat.empty();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(
        url.endsWith("/me")
          ? { unread: { chat: 2, announcements: 5 } }
          : { threads: [{ unreadCount: 1 }] }
      )
    )
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
/** The wait for the script, and then the page's own. */
const settle = async () => {
  await act(() => vi.advanceTimersByTimeAsync(CLERK_WAIT_MS));
  await act(() => vi.advanceTimersByTimeAsync(3000));
};

it("counts what waits without the sign-in script", async () => {
  clerk = { isLoaded: false };
  render(<Page />);
  await settle();
  expect(screen.getByLabelText("8 unread")).toBeTruthy();
});

it("asks nothing for one who is signed out", async () => {
  clerk = { isLoaded: true, userId: null };
  render(<Page />);
  await settle();
  expect(fetch).not.toHaveBeenCalled();
});
