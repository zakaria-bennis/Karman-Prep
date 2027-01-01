// @vitest-environment jsdom
// One chat, before it is connected: what is written waits in the box, and is never lost or sent nowhere
// (pressed through on 2026-12-23). And what a tutor's chat says and offers.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
import { WAITING } from "@/lib/moderation/later";
import ChatThread from "./ChatThread";
import { chat, meet, type Msg, type Thread } from "./chatStore";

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

it("a message of their own that waits says so, under itself, and the next says Delivered", () => {
  const mine = (id: string, over: Partial<Msg>): Msg => ({
    id,
    from: "me",
    at: Date.now(),
    text: id,
    reactions: {},
    state: "sent",
    ...over,
  });
  const msgs = [mine("the photo", { note: WAITING }), mine("the words", {})];
  render(
    <ChatThread
      thread={{ ...thread, msgs }}
      presence="online"
      paused={false}
      live
      ready
      peer="Classmate"
    />
  );
  expect(screen.getAllByText(/Waiting to be checked|Delivered/).map((p) => p.textContent)).toEqual([
    "Waiting to be checked",
    "Delivered",
  ]);
  cleanup();
});

describe("a paused student's chats", () => {
  const paused = (over: Partial<Thread>, tutorReviews = true) =>
    render(
      <ChatThread
        thread={{ ...thread, ...over }}
        presence="online"
        paused
        tutorReviews={tutorReviews}
        live
        ready
        peer="Classmate"
      />
    );

  it.each([
    ["the class chat", { id: "class", kind: "class" as const, channelId: "room" }],
    ["a classmate's chat", {}],
  ])("%s has no box, and points to the tutor", (_, over) => {
    paused(over);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(
      screen.getByText(
        "Paused until your tutor reviews your chats. You can still write to your tutor."
      )
    ).toBeInTheDocument();
  });

  it("with no tutor, says who looks instead", () => {
    paused({}, false);
    expect(screen.getByText("Paused until Karman's team reviews your chats.")).toBeInTheDocument();
  });

  it("offers no reaction or reply where nothing would arrive, and both in the tutor's chat", () => {
    const msgs = [{ id: "1", from: "user_student", at: Date.now(), text: "Hi", reactions: {} }];
    paused({ msgs });
    fireEvent.click(screen.getByRole("button", { name: /Hi/ }));
    expect(screen.queryByRole("group", { name: "React or reply" })).toBeNull();
    cleanup();
    paused({ id: "tutor", kind: "tutor", msgs });
    fireEvent.click(screen.getByRole("button", { name: /Hi/ }));
    expect(screen.getByRole("group", { name: "React or reply" })).toBeInTheDocument();
  });

  it("the tutor's chat keeps its box", () => {
    paused({ id: "tutor", kind: "tutor" });
    expect(screen.getByRole("textbox", { name: "Message" })).toBeInTheDocument();
    expect(screen.queryByText(/^Paused/)).toBeNull();
  });
});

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

describe("a tutor among students (founder, 2026-12-28)", () => {
  const said = (id: string, from: string): Msg => ({
    id,
    from,
    at: Date.now(),
    text: `Hello from ${from}`,
    reactions: {},
  });
  const draw = (thread: Thread) =>
    render(
      <ChatThread thread={thread} presence="online" paused={false} live ready peer="Classmate" />
    ).container;
  const caps = (el: HTMLElement) => el.querySelectorAll("[data-tutor]").length;
  meet("user_daniel", "Daniel", "tutor");
  meet("user_mate", "Maya");

  it("wears the cap over their own chat and beside what they write", () => {
    const el = draw({
      ...thread,
      id: "tutor",
      kind: "tutor",
      name: "Daniel",
      with: "user_daniel",
      msgs: [said("1", "user_daniel")],
    });
    expect(caps(el)).toBe(2);
    expect(screen.getByText("Tutor")).toBeInTheDocument();
  });

  it("is the only one with a cap in the class chat", () => {
    const el = draw({
      ...thread,
      id: "class",
      kind: "class",
      name: "Class chat",
      with: undefined,
      msgs: [said("1", "user_mate"), said("2", "user_daniel")],
    });
    expect(caps(el.querySelector("header + div")!)).toBe(1);
    expect(screen.getAllByText("Tutor")).toHaveLength(1);
  });
});

describe("a message that didn't send", () => {
  const lost: Msg = {
    id: "m1",
    from: "me",
    at: Date.now(),
    text: "Hi",
    reactions: {},
    state: "blocked",
    note: "That didn't send. Try again in a minute.",
    again: true,
  };
  const draw = (msg: Msg, over: Partial<Thread> = {}, paused = false) =>
    render(
      <ChatThread
        thread={{ ...thread, ...over, msgs: [msg] }}
        presence="online"
        paused={paused}
        live
        ready
        peer="Classmate"
      />
    );
  const button = () => screen.queryByRole("button", { name: "Send again" });

  it.each([
    ["one to one", {}],
    ["the class chat", { id: "class", kind: "class" as const, channelId: "room" }],
  ])("offers to send it again: %s", (_, over) => {
    const again = vi.spyOn(chat, "again").mockImplementation(() => undefined);
    draw(lost, over);
    fireEvent.click(button()!);
    expect(again).toHaveBeenCalledWith({ ...thread, ...over }.id, "m1");
  });

  it("offers nothing while it is on its way, for one the check stopped, or where nothing can be sent", () => {
    draw({ ...lost, state: "sending", note: undefined, again: undefined });
    expect(button()).toBeNull();
    cleanup();
    draw({ ...lost, again: undefined });
    expect(button()).toBeNull();
    cleanup();
    draw(lost, { closed: true });
    expect(button()).toBeNull();
    cleanup();
    draw(lost, {}, true);
    expect(button()).toBeNull();
  });
});
