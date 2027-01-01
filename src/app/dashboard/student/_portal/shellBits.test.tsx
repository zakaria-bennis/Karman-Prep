// @vitest-environment jsdom
// The mark on Chat's icon before Chat is opened, in a browser that never loads the sign-in script (an ad blocker):
// the student is signed in by the cookie, and what waits is counted all the same.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { chat, store } from "./chatStore";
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

/** A server with `n` private messages waiting; what it says of the chats changes with them. */
const server = (n: { waiting: number }) =>
  vi.fn(async (url: string) =>
    Response.json(
      url.endsWith("/presence")
        ? { typing: [], news: `${n.waiting}` }
        : url.endsWith("/me")
          ? { news: `${n.waiting}`, unread: { chat: 0, announcements: 0 } }
          : { threads: [{ unreadCount: n.waiting }] }
    )
  );

it("counts again about once a minute and when the page is looked at again, and reads only when something is new", async () => {
  clerk = { isLoaded: false };
  const now = { waiting: 1 };
  const ask = server(now);
  vi.stubGlobal("fetch", ask);
  render(<Page />);
  await settle();
  expect(screen.getByLabelText("1 unread")).toBeTruthy();
  ask.mockClear();
  // nothing new: one small question a minute
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(ask.mock.calls.map(([url]) => url)).toEqual(["/api/chat/presence"]);
  now.waiting = 3;
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByLabelText("3 unread")).toBeTruthy();
  now.waiting = 4;
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByLabelText("4 unread")).toBeTruthy();
});

it("counts what came after Chat was left, and keeps the mark when a read fails", async () => {
  clerk = { isLoaded: false };
  const now = { waiting: 0 };
  vi.stubGlobal("fetch", server(now));
  render(<Page />);
  await settle();
  // Chat was opened, read and left: its chats stay as they were then
  const thread = { id: "tutor", kind: "tutor" as const, name: "Tutor", msgs: [], unread: 0 };
  act(() => store.set({ live: true, threads: [thread] }));
  now.waiting = 2;
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByLabelText("2 unread")).toBeTruthy();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 503 }))
  );
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByLabelText("2 unread")).toBeTruthy();
  // Chat is open again: its own marks count
  act(() => store.set({ live: true, threads: [thread] }));
  expect(screen.queryByLabelText(/unread/)).toBeNull();
  act(() => store.set({ live: false, threads: [] }));
});
