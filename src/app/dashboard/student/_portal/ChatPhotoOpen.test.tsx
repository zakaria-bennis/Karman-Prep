// @vitest-environment jsdom
// A photo in a chat opens to the whole screen, as a question does: a worksheet must be readable.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("./portalData", () => ({ usePortalData: () => null, useSittingsSoon: () => {} }));
import ChatThread from "./ChatThread";
import type { Thread } from "./chatStore";

const thread: Thread = {
  id: "dm",
  kind: "dm",
  name: "Maya",
  loaded: true,
  unread: 0,
  msgs: [
    { id: "1", from: "maya", at: 1, text: "Hi", reactions: {} },
    { id: "2", from: "maya", at: 2, photo: "https://s/sheet.jpg", reactions: {} },
  ],
};
const draw = (paused = false) =>
  render(
    <div className="kp-shell">
      <ChatThread thread={thread} presence="online" paused={paused} live ready peer="Student" />
    </div>
  );
const button = (name: RegExp | string) => screen.getByRole("button", { name });
const whole = () => screen.queryByRole("dialog", { name: "Photo" });
afterEach(cleanup);

it("is offered where its reactions are, and the focus is back on the message after it", () => {
  draw();
  fireEvent.click(button(/: Hi$/));
  expect(screen.queryByRole("button", { name: "Open" })).toBeNull();
  fireEvent.click(button(/: Photo$/));
  // reacting and replying are still there
  expect(button("Thumbs up")).toBeInTheDocument();
  expect(button("Reply")).toBeInTheDocument();
  fireEvent.click(button("Open"));
  expect(whole()!.querySelector("img")).toHaveAttribute("src", "https://s/sheet.jpg");
  expect(button("Close")).toHaveFocus();
  act(() => void fireEvent.keyDown(window, { key: "Escape" }));
  expect(whole()).toBeNull();
  expect(button(/: Photo$/)).toHaveFocus();
});

it("opens at once where nothing can be written or reacted to", () => {
  draw(true);
  fireEvent.click(button(/: Photo$/));
  expect(whole()).not.toBeNull();
  fireEvent.click(button("Close"));
  expect(whole()).toBeNull();
});
