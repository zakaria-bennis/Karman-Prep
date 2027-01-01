// @vitest-environment jsdom
// A message that didn't send, and the page loaded again: its words are back in that chat's box, for the same
// account only, and never for one that had arrived after all.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
import type { Msg, Thread } from "./chatStore";

const lost = (text: string, more: Partial<Msg> = {}): Msg => ({
  id: `m-${text}`,
  from: "me",
  at: Date.now(),
  text,
  reactions: {},
  state: "blocked",
  note: "That didn't send. Try again in a minute.",
  again: true,
  ...more,
});
const thread = (msgs: Msg[]): Thread => ({
  id: "dm-a",
  kind: "dm",
  name: "Ana D.",
  with: "a",
  peerId: "a",
  loaded: true,
  unread: 0,
  msgs,
});
/** The page as it is when it has just been loaded. */
const load = async (who: string | null, msgs: Msg[]) => {
  cleanup();
  vi.resetModules();
  const { store } = await import("./chatStore");
  const { unsent } = await import("./chatUnsent");
  const { default: ChatThread } = await import("./ChatThread");
  store.set({ live: true, threads: [thread(msgs)] });
  unsent.account(who);
  render(
    <ChatThread
      thread={thread(msgs)}
      presence="online"
      paused={false}
      live
      ready
      peer="Classmate"
    />
  );
  const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
  return { box, unsent, store };
};
beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

describe("words that didn't send", () => {
  it("are back in the chat's box after each reload, until it is sent or cleared", async () => {
    await load("a@x.co", [lost("See you at 5"), lost("Bring the book")]);
    expect((await load("a@x.co", [])).box.value).toBe("See you at 5\nBring the book");
    const { box } = await load("a@x.co", []);
    expect(box.value).toBe("See you at 5\nBring the book");
    fireEvent.change(box, { target: { value: "" } });
    expect((await load("a@x.co", [])).box.value).toBe("");
  });

  it("are never shown to another account, nor kept under its name", async () => {
    await load("a@x.co", [lost("Private")]);
    expect((await load("b@x.co", [])).box.value).toBe("");
    expect(sessionStorage.length).toBe(0);
    // the first one's message still on the page when the next signs in
    const { unsent } = await load("a@x.co", [lost("Private")]);
    unsent.account("b@x.co");
    unsent.keep();
    expect(sessionStorage.length).toBe(0);
  });

  it("are not kept when no one can be named, or the check stopped them", async () => {
    await load(null, [lost("Hi")]);
    await load("a@x.co", [lost("My number", { again: undefined })]);
    expect(sessionStorage.length).toBe(0);
  });

  it("do not come back beside the same message, arrived after all", async () => {
    await load("a@x.co", [lost("Got it")]);
    const there = lost("Got it", { id: "s1", state: "sent", again: undefined, note: undefined });
    expect((await load("a@x.co", [there])).box.value).toBe("");
    expect(sessionStorage.length).toBe(0);
  });
});
