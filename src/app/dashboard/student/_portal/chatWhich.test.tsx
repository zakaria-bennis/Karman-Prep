// @vitest-environment jsdom
// Which chat is open beside the list. The class chat must never stand where a private one was: an answer meant for
// one person would go to everybody.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Chat from "./Chat";
import { connectLive } from "./chatLive";
import { chat, meet, store, type Thread } from "./chatStore";

vi.mock("@/lib/portal/sittings-actions", () => ({}));
const signed = vi.hoisted(() => ({ who: "user_dana" as string | undefined }));
vi.mock("./play/useClerkWho", () => ({
  useClerkWho: () => ({ ready: true, who: signed.who }),
}));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("./chatLive", () => ({ connectLive: vi.fn(async () => () => {}) }));

const room: Thread = {
  id: "class",
  kind: "class",
  name: "Tuesday class",
  channelId: "room",
  loaded: true,
  unread: 0,
  msgs: [],
};
const dm = (who: string, name: string): Thread => ({
  ...room,
  id: `dm-${who}`,
  kind: "dm",
  name,
  channelId: undefined,
  with: who,
  peerId: who,
});
const maya = dm("user_maya", "Maya");
const all = [room, maya, dm("user_omar", "Omar")];

type Props = Partial<Parameters<typeof Chat>[0]>;
const draw = (p: Props = {}) => <Chat rail alone={false} onTrail={() => {}} {...p} />;
const arrive = (threads = all) =>
  act(async () => store.set({ ...store.get(), live: true, threads }));
const open = async (p: Props = {}) => {
  const page = render(draw(p));
  await arrive();
  return page;
};
const press = (name: RegExp) => act(async () => screen.getByRole("button", { name }).click());
const shown = () =>
  screen
    .queryAllByRole("region")
    .map((r) => r.getAttribute("aria-label"))
    .filter((name) => name !== "Chats");
/** Loaded again: nothing is left but what the browser keeps. */
const reload = async (p?: Props) => {
  cleanup();
  store.set({ ...store.get(), live: false });
  chat.empty();
  return open(p);
};

beforeEach(() => {
  sessionStorage.clear();
  store.set({ ...store.get(), live: false });
  chat.empty();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("begins with the class chat, where none has been open", async () => {
  await open();
  expect(shown()).toEqual(["Tuesday class"]);
});

it("a private chat is open again after a reload, and after another page", async () => {
  await open();
  await press(/Maya/);
  expect(shown()).toEqual(["Maya"]);
  cleanup();
  await open();
  expect(shown()).toEqual(["Maya"]);
  await reload();
  expect(shown()).toEqual(["Maya"]);
});

it("one begun and not yet written in is open again too", async () => {
  await open();
  await act(async () => store.set({ ...store.get(), peers: ["user_new"] }));
  await press(/New chat/);
  await press(/user_new/);
  await reload();
  await act(async () => store.set({ ...store.get(), peers: ["user_new"] }));
  expect(shown()).toEqual(["user_new"]);
});

it("the names of New chat are brought into view: below a long list they open out of it", async () => {
  const into = vi.fn();
  Element.prototype.scrollIntoView = into;
  await open();
  await act(async () => store.set({ ...store.get(), peers: ["user_new"] }));
  into.mockClear();
  await press(/New chat/);
  const box = screen.getByRole("button", { name: /user_new/ }).closest("div");
  expect(into.mock.contexts).toContain(box);
  into.mockClear();
  await press(/New chat/);
  expect(into.mock.contexts).not.toContain(box);
});

it("the chat chosen after the one that was asked for is the one that is open again", async () => {
  const onChoose = vi.fn();
  await open({ openWith: { id: "user_maya", name: "Maya" }, onChoose });
  expect(shown()).toEqual(["Maya"]);
  await press(/Omar/);
  // the page that asked takes the question out of its address
  expect(onChoose).toHaveBeenCalledOnce();
  await reload();
  expect(shown()).toEqual(["Omar"]);
});

it("none is open when the one that was is gone", async () => {
  await open();
  await press(/Maya/);
  await arrive([room]);
  expect(shown()).toEqual([]);
  expect(screen.getByText("Choose a chat")).toBeInTheDocument();
  cleanup();
  render(draw());
  await arrive([room]);
  expect(shown()).toEqual([]);
});

it("none is open when it can't be known which was", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  await open();
  expect(shown()).toEqual([]);
});

it("none is open when the person asked for is not there", async () => {
  await open({ begins: false });
  expect(shown()).toEqual([]);
});

it("nor is the one that was open last, and another can still be chosen", async () => {
  await open();
  await press(/Maya/);
  await reload({ begins: false });
  expect(shown()).toEqual([]);
  await press(/Omar/);
  expect(shown()).toEqual(["Omar"]);
});

it("a parent's chat that is closed doesn't leave the class chat in its place", async () => {
  const beside = { name: "Ana", pane: <section aria-label="Ana" />, close: () => {} };
  const page = await open({ beside });
  expect(shown()).toEqual(["Ana"]);
  await act(async () => page.rerender(draw()));
  expect(shown()).toEqual([]);
});

it("the chat asked for is there at once when it is known, and says it is on its way when not", async () => {
  // the chats have not answered yet
  vi.mocked(connectLive).mockReturnValue(new Promise(() => {}));
  const openWith = { id: "user_maya", name: "Maya" };
  const page = await open({ openWith });
  expect(shown()).toEqual(["Maya"]);
  await act(async () => page.rerender(draw({ openWith: { id: "user_new", name: "Nia" } })));
  expect(shown()).toEqual([]);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  vi.mocked(connectLive).mockImplementation(async () => () => {});
});

it("stays with the person, when a class's tutor takes the place their Private one had", async () => {
  const tutor = (id: string, name: string): Thread => ({
    ...dm(`user_${name}`, name),
    id,
    kind: "tutor",
  });
  await open();
  await arrive([tutor("tutor", "Sam")]);
  await press(/Sam/);
  const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
  fireEvent.change(box(), { target: { value: "Dear Sam" } });
  await arrive([room, tutor("tutor", "Dana"), tutor("private-tutor", "Sam")]);
  expect(shown()).toEqual(["Sam"]);
  expect(box()).toHaveValue("Dear Sam");
  await press(/Dana/);
  expect(box()).toHaveValue("");
});

it("New chat takes the keyboard to its first name, and Escape brings it back", async () => {
  meet("user_zoe", "Zoe");
  await open();
  await act(async () => store.set({ ...store.get(), peers: ["user_zoe"] }));
  await press(/New chat/);
  expect(screen.getByRole("button", { name: /Zoe/ })).toHaveFocus();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("button", { name: /Zoe/ })).toBeNull();
  expect(screen.getByRole("button", { name: /New chat/ })).toHaveFocus();
});
