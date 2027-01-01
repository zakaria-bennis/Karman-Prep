// @vitest-environment jsdom
// A student with a class and a Private tutor of their own: which tutor each chat is with, where that one is, and that a
// parent can read both: the Private one's from the day the class ends, with what was written before.
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Chat from "./Chat";
import { chat, store, type Thread } from "./chatStore";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("./play/useClerkWho", () => ({ useClerkWho: () => ({ ready: true, who: "user_maya" }) }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("./chatLive", () => ({ connectLive: vi.fn(async () => () => {}) }));

const tutor = (id: string, name: string, more: Partial<Thread> = {}): Thread => ({
  id,
  kind: "tutor",
  name,
  with: id,
  peerId: id,
  loaded: true,
  unread: 0,
  msgs: [],
  ...more,
});
const dana = tutor("tutor", "Dana");
const sam = tutor("private-tutor", "Sam", { presence: "online" });
const open = async (threads: Thread[], name: string) => {
  render(<Chat rail alone={false} onTrail={() => {}} />);
  await act(async () =>
    store.set({
      ...store.get(),
      live: true,
      paused: true,
      presence: "after",
      peers: ["private-tutor", "user_leo"],
      threads,
    })
  );
  await act(async () => screen.getByRole("button", { name: new RegExp(name) }).click());
  return within(screen.getByRole("region", { name }));
};
const PARENT = "Your parent can read this chat.";
beforeEach(() => {
  sessionStorage.clear();
  chat.empty();
});
afterEach(() => {
  cleanup();
  store.set({ ...store.get(), live: false, paused: false, presence: "online" });
});

it("the class tutor's", async () => {
  const pane = await open([dana, sam], "Dana");
  expect(pane.getByText("Your class tutor")).toBeInTheDocument();
  expect(pane.getByText(PARENT)).toBeInTheDocument();
  expect(pane.getByText("After hours")).toBeInTheDocument();
  expect(pane.getByText(/^Your tutor is back at/)).toBeInTheDocument();
});

it("the Private tutor's, who is here, and the student is told of their parent there too", async () => {
  const pane = await open([dana, sam], "Sam");
  expect(pane.getByText("Your Private tutor")).toBeInTheDocument();
  expect(pane.getByText(PARENT)).toBeInTheDocument();
  expect(pane.getByText("Online")).toBeInTheDocument();
  expect(pane.queryByText(/^Your tutor is back at/)).toBeNull();
  // the same in the list
  const row = within(screen.getByRole("button", { name: /Sam/ }));
  expect(row.getByLabelText("Online")).toBeInTheDocument();
});

it("both can be written to while the chats with other students are paused", async () => {
  for (const name of ["Dana", "Sam"]) {
    const pane = await open([dana, sam], name);
    expect(pane.getByRole("textbox", { name: "Message" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New chat" })).toBeNull();
    cleanup();
  }
});

it("a tutor is not among the classmates of New chat", async () => {
  await open([dana, sam], "Dana");
  await act(async () => store.set({ ...store.get(), paused: false }));
  await act(async () => screen.getByRole("button", { name: "New chat" }).click());
  expect(screen.getByRole("button", { name: /user_leo/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /private-tutor/ })).toBeNull();
});

it("a student on a Private plan who has a class too can reach both", async () => {
  render(<Chat rail={false} alone onTrail={() => {}} />);
  const room: Thread = { ...dana, id: "class", kind: "class", name: "Tuesday class" };
  await act(async () => store.set({ ...store.get(), live: true, threads: [room, dana, sam] }));
  for (const name of [/Tuesday class/, /Dana/, /Sam/])
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  // and their tutor alone, without a list, where that is all they have
  await act(async () => store.set({ ...store.get(), threads: [dana] }));
  expect(screen.getByRole("region", { name: "Dana" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Chats" })).toBeNull();
});

it.each([
  ["America/Los_Angeles", "7:00 AM"],
  ["America/New_York", "10:00 AM"],
])("a tutor is back at the hour it is for the reader, in %s", async (zone, hour) => {
  const before = process.env.TZ;
  process.env.TZ = zone;
  vi.useFakeTimers({ now: new Date("2027-01-01T07:42:00Z") });
  try {
    const pane = await open([dana], "Dana");
    expect(pane.getByText(/^Your tutor is back at/)).toHaveTextContent(
      `Your tutor is back at ${hour}. The assistant answers until then.`
    );
  } finally {
    vi.useRealTimers();
    process.env.TZ = before;
  }
});

it("with one tutor it stays Your tutor", async () => {
  const pane = await open([dana], "Dana");
  expect(pane.getByText("Your tutor")).toBeInTheDocument();
});
