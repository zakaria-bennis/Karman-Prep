// @vitest-environment jsdom
// One chat, before it is connected: what is written waits in the box, and is never lost or sent nowhere
// (pressed through on 2026-12-23). And what a tutor's chat says and offers.
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import ChatThread from "./ChatThread";
import { chat, type Thread } from "./chatStore";

const thread: Thread = {
  id: "dm-user_student",
  kind: "dm",
  name: "Ana D.",
  with: "user_student",
  peerId: "user_student",
  loaded: true,
  unread: 0,
  msgs: [],
};
const page = (ready: boolean, peer: "Student" | "Classmate" = "Student") => (
  <ChatThread thread={thread} presence="online" paused={false} live ready={ready} peer={peer} />
);

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => vi.restoreAllMocks());

describe("a chat before it is connected", () => {
  it("keeps the words in the box, then sends them", () => {
    const send = vi.spyOn(chat, "send").mockImplementation(() => undefined);
    const { rerender } = render(page(false));
    const box = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" });
    fireEvent.change(box, { target: { value: "See you Saturday" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(send).not.toHaveBeenCalled();
    expect(box.value).toBe("See you Saturday");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

    rerender(page(true));
    fireEvent.keyDown(box, { key: "Enter" });
    expect(send).toHaveBeenCalledWith(
      thread.id,
      expect.objectContaining({ text: "See you Saturday" })
    );
    expect(box.value).toBe("");
  });

  it("calls a tutor's student a student", () => {
    render(page(true));
    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(screen.queryByText("Classmate")).toBeNull();
  });

  it("offers saved questions to a student only: pressed by a tutor, it took the page down", () => {
    const { rerender } = render(page(true));
    expect(screen.queryByRole("button", { name: "Bring a question" })).toBeNull();
    rerender(page(true, "Classmate"));
    expect(screen.getByRole("button", { name: "Bring a question" })).toBeInTheDocument();
  });
});
