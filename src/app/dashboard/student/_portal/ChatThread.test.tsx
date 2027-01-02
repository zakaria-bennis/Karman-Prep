// @vitest-environment jsdom
// One chat, before it is connected: what is written waits in the box, and is never lost or sent nowhere
// (pressed through on 2026-12-23). And what a tutor's chat says and offers.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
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

describe("the box a message is written in", () => {
  const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
  const touch = (on: boolean) =>
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: on && q.includes("coarse") }));
  afterEach(() => {
    fireEvent.change(box(), { target: { value: "" } });
    cleanup();
    vi.unstubAllGlobals();
  });

  it("takes a new line from Shift+Enter, and sends the lines with Enter", () => {
    touch(false);
    const send = vi.spyOn(chat, "send").mockImplementation(() => undefined);
    render(page(true));
    fireEvent.change(box(), { target: { value: "One" } });
    // not prevented: the browser puts the line in
    expect(fireEvent.keyDown(box(), { key: "Enter", shiftKey: true })).toBe(true);
    expect(send).not.toHaveBeenCalled();
    fireEvent.change(box(), { target: { value: "One\nTwo" } });
    expect(box().value).toBe("One\nTwo");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(send).toHaveBeenCalledWith(thread.id, expect.objectContaining({ text: "One\nTwo" }));
  });

  it("sends with a phone's own Enter, whose next letter is to be a capital", () => {
    touch(true);
    const send = vi.spyOn(chat, "send").mockImplementation(() => undefined);
    render(page(true));
    fireEvent.change(box(), { target: { value: "Done. " } });
    fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });
    expect(send).toHaveBeenCalledTimes(1);
    expect(box().enterKeyHint ?? box().getAttribute("enterkeyhint")).toBe("send");
  });

  it("keeps a text too long for one message whole, says by how much, and sends it once it fits", () => {
    const send = vi.spyOn(chat, "send").mockImplementation(() => {});
    render(page(true));
    expect(box()).not.toHaveAttribute("maxlength");
    fireEvent.change(box(), { target: { value: "a".repeat(2001) } });
    expect(
      screen.getByText("1 character too long. One message can hold 2,000.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.keyDown(box(), { key: "Enter" });
    fireEvent.submit(box().closest("form")!);
    expect(send).not.toHaveBeenCalled();
    expect(box()).toHaveValue("a".repeat(2001));
    fireEvent.change(box(), { target: { value: "a".repeat(2000) } });
    expect(screen.queryByText(/too long/)).toBeNull();
    fireEvent.submit(box().closest("form")!);
    expect(send).toHaveBeenCalledOnce();
  });
});

it("a photo that can't be drawn says what it is, in place of an empty bubble", () => {
  const msgs: Msg[] = [
    {
      id: "p",
      from: "me",
      at: Date.now(),
      text: "",
      photo: "blob:x",
      reactions: {},
      state: "sent",
    },
  ];
  const { container } = render(
    <ChatThread
      thread={{ ...thread, msgs }}
      presence="online"
      paused={false}
      live
      ready
      peer="Student"
    />
  );
  fireEvent.error(container.querySelector("img")!);
  expect(screen.getByText("Photo")).toBeInTheDocument();
  expect(container.querySelector("img")).toBeNull();
});
