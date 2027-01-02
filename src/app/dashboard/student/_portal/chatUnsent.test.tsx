// @vitest-environment jsdom
// The page loaded again: a message that didn't send is there as it was, each by itself and able to be sent again,
// and what was being typed is in its box. For the same account only, and never for one that had arrived after all.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
const load = async (who: string | null, msgs: Msg[], more: Partial<Thread> = {}) => {
  cleanup();
  vi.resetModules();
  const { chat, store, drafts, useChat } = await import("./chatStore");
  const { unsent } = await import("./chatUnsent");
  const { outgoing } = await import("./chatOutgoing");
  const { default: ChatThread } = await import("./ChatThread");
  const again = vi.fn();
  store.set({ live: true, threads: [{ ...thread(msgs), ...more }] });
  store.remote({ again, open: vi.fn(), typing: vi.fn(), read: vi.fn() } as never);
  unsent.account(who);
  const Page = () => {
    const now = useChat();
    return (
      <ChatThread
        thread={now.threads[0]!}
        presence="online"
        paused={false}
        live
        ready
        peer="Classmate"
      />
    );
  };
  await act(async () => void render(<Page />));
  const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
  return { box, unsent, chat, store, drafts, outgoing, again };
};
const texts = (store: { get: () => { threads: Thread[] } }) =>
  store.get().threads[0]!.msgs.map((m) => m.text);
beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

describe("messages that didn't send", () => {
  it("are there after each reload, each by itself, and the box is free", async () => {
    await load("a@x.co", [lost("See you at 5"), lost("Bring the book"), lost("Room 2")]);
    for (const time of [1, 2]) {
      const { box, store } = await load("a@x.co", []);
      expect(texts(store), `reload ${time}`).toEqual(["See you at 5", "Bring the book", "Room 2"]);
      expect(screen.getAllByRole("button", { name: "Send again" })).toHaveLength(3);
      expect(box.value).toBe("");
    }
  });

  it("go out as the same message, so one that had arrived is never there twice", async () => {
    const first = await load("a@x.co", [lost("See you at 5")]);
    const key = JSON.parse(sessionStorage.getItem("kp-chat-unsent")!).chats.a[0].key;
    expect(key).toBeTruthy();
    expect(first.outgoing.size).toBe(0);
    const { outgoing, again, store } = await load("a@x.co", []);
    const id = store.get().threads[0]!.msgs[0]!.id;
    expect(outgoing.get(id)).toMatchObject({ key, body: { text: "See you at 5" } });
    fireEvent.click(screen.getByRole("button", { name: "Send again" }));
    expect(again).toHaveBeenCalledWith(expect.objectContaining({ id: "dm-a" }), id);
  });

  it("say so once for a photo, which the browser can't keep", async () => {
    await load("a@x.co", [lost("", { photo: "blob:here" })]);
    await load("a@x.co", []);
    expect(screen.getByText("Your photo didn't send. Choose it again.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send again" })).toBeNull();
    await load("a@x.co", []);
    expect(screen.queryByText(/Your photo didn't send/)).toBeNull();
  });

  it("are never shown to another account, nor kept under its name", async () => {
    await load("a@x.co", [lost("Private")]);
    expect(texts((await load("b@x.co", [])).store)).toEqual([]);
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
    expect(texts((await load("a@x.co", [there])).store)).toEqual(["Got it"]);
    expect(sessionStorage.length).toBe(0);
  });
});

describe("a chat whose place another person has taken", () => {
  const sam = { id: "tutor", kind: "tutor", name: "Sam", with: "sam", peerId: "sam" } as const;
  const dana = { ...sam, name: "Dana", with: "dana", peerId: "dana" };

  it("gives the new one nothing that was meant for the one before", async () => {
    const { box } = await load("a@x.co", [lost("Only for Sam")], sam);
    fireEvent.change(box, { target: { value: "Dear Sam" } });
    const now = await load("a@x.co", [], dana);
    expect(texts(now.store)).toEqual([]);
    expect(now.box.value).toBe("");
    // and the one it was meant for has it, in the place they have now
    const moved = await load("a@x.co", [], { ...sam, id: "private-tutor" });
    expect(texts(moved.store)).toEqual(["Only for Sam"]);
    expect(moved.box.value).toBe("Dear Sam");
  });

  it("nor another class what was meant for the one before", async () => {
    const room = { id: "class", kind: "class", peerId: undefined } as const;
    await load("a@x.co", [lost("Old class")], { ...room, channelId: "c1" });
    const now = await load("a@x.co", [], { ...room, channelId: "c2" });
    expect(texts(now.store)).toEqual([]);
  });

  it("also while the page stays open", async () => {
    const mine = lost("Only for Sam");
    const { store, unsent } = await load("a@x.co", [mine], sam);
    unsent.keep();
    await act(async () => {
      store.set({
        threads: [
          // the live chat may have carried it along
          { ...thread([mine]), ...dana },
          { ...thread([]), ...sam, id: "private-tutor" },
        ],
      });
      unsent.keep();
    });
    const [first, own] = store.get().threads;
    expect(first!.msgs).toEqual([]);
    expect(own!.msgs.map((m) => m.text)).toEqual(["Only for Sam"]);
  });

  it.each([
    [
      "a class, once its tutor has a second",
      { id: "class", kind: "class", peerId: undefined, channelId: "c1" },
      "class-c1",
      { ...thread([]), id: "class-c2", kind: "class", peerId: undefined, channelId: "c2" },
    ],
    [
      "a tutor, once their chat is an ordinary one",
      { id: "tutor", kind: "tutor", with: "sam", peerId: "sam" },
      "dm-sam",
      thread([]),
    ],
  ] as [string, Partial<Thread>, string, Thread][])(
    "and it goes along when its place is gone: %s",
    async (_, was, id, other) => {
      const mine = lost("Kept");
      const { store, unsent } = await load("a@x.co", [mine], was);
      await act(async () => unsent.keep());
      await act(async () => {
        store.set({ threads: [other, { ...thread([]), ...was, id }] });
        unsent.keep();
      });
      const [first, own] = store.get().threads;
      expect(first!.msgs).toEqual([]);
      expect(own!.msgs.map((m) => m.text)).toEqual(["Kept"]);
      // once only, however often it is kept
      await act(async () => unsent.keep());
      expect(store.get().threads[1]!.msgs).toHaveLength(1);
    }
  );
});

it("a message still on its way is there after a reload, to send again", async () => {
  await load("a@x.co", [
    lost("On its way", { state: "sending", again: undefined, note: undefined }),
  ]);
  const { store } = await load("a@x.co", []);
  expect(texts(store)).toEqual(["On its way"]);
  expect(screen.getByText(/That didn't send. Try again in a minute./)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send again" })).toBeInTheDocument();
});

it("what was put back stays when the sign-in script comes late", async () => {
  await load("a@x.co", [lost("Kept")]);
  const { box, chat, store, unsent } = await load("a@x.co", []);
  fireEvent.change(box, { target: { value: "Half a" } });
  await act(async () => {
    // the wait is over and it can't be told who it is, then it can
    chat.account(undefined);
    chat.account("user_a");
    unsent.keep();
  });
  expect(texts(store)).toEqual(["Kept"]);
  const after = await load("a@x.co", []);
  expect(after.box.value).toBe("Half a");
});

describe("what is being typed", () => {
  it("is in the box after a reload, as it was last, until it is sent or cleared", async () => {
    const { box } = await load("a@x.co", [lost("Old")]);
    fireEvent.change(box, { target: { value: "I got" } });
    fireEvent.change(box, { target: { value: "I got stuck on" } });
    const after = await load("a@x.co", []);
    expect(after.box.value).toBe("I got stuck on");
    expect(texts(after.store)).toEqual(["Old"]);
    fireEvent.change(after.box, { target: { value: "" } });
    expect((await load("a@x.co", [])).box.value).toBe("");
  });

  it("is never another account's", async () => {
    const { box } = await load("a@x.co", []);
    fireEvent.change(box, { target: { value: "Private" } });
    expect((await load("b@x.co", [])).box.value).toBe("");
    const again = await load("a@x.co", []);
    fireEvent.change(again.box, { target: { value: "Private" } });
    again.unsent.account("b@x.co");
    expect(again.drafts.size).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
