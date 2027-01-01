// @vitest-environment jsdom
// What the list of chats says: of a message that wasn't sent, and of a class chat that isn't there.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Chat from "./Chat";
import { chat, meet, store, type Msg, type Thread } from "./chatStore";

const portal = vi.hoisted(() => ({ now: {} as Record<string, unknown> }));
vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("./play/useClerkWho", () => ({ useClerkWho: () => ({ ready: true, who: "user_maya" }) }));
vi.mock("./portalData", () => ({ usePortalData: () => portal.now }));
vi.mock("./chatLive", () => ({ connectLive: vi.fn(async () => () => {}) }));

const NOT_READY = "Your class chat isn\u2019t ready yet.";
const thread = (kind: "class" | "tutor", msgs: Msg[] = []): Thread => ({
  id: kind,
  kind,
  name: kind === "class" ? "Tuesday class" : "Dana",
  loaded: true,
  unread: 0,
  msgs,
});
const open = async (threads: Thread[]) => {
  render(<Chat rail={false} alone={false} onTrail={() => {}} />);
  await act(async () => store.set({ ...store.get(), live: true, threads }));
};
beforeEach(() => chat.empty());
afterEach(cleanup);

it("a message that wasn't sent is not shown as if it had been", async () => {
  const mine: Msg = { id: "1", from: "me", at: Date.now(), text: "Call me", reactions: {} };
  await open([
    thread("class", [{ ...mine, state: "blocked" }]),
    thread("tutor", [{ ...mine, state: "sent" }]),
  ]);
  const row = screen.getByRole("button", { name: /Tuesday class/ });
  expect(row).toHaveTextContent("Not sent");
  expect(row).not.toHaveTextContent("You:");
  expect(screen.getByRole("button", { name: /Dana/ })).toHaveTextContent("You: Call me");
});

it.each([
  ["a Cohort student whose class has no chat", { plan: "cohort" }, [thread("tutor")], true],
  ["one placed in a class", { plan: "practice", inClass: true }, [thread("tutor")], true],
  ["one whose class chat is there", { plan: "cohort" }, [thread("class"), thread("tutor")], false],
  ["one with no class", { plan: "private" }, [thread("tutor")], false],
])("%s", async (_, data, threads, said) => {
  portal.now = data;
  await open(threads);
  expect(!!screen.queryByText(NOT_READY)).toBe(said);
});

it("tells two people with one short name apart by the names the page was given", async () => {
  const names = new Map([
    ["a", "Maya Chen"],
    ["b", "Maya Cole"],
    ["c", "Maya Cruz"],
  ]);
  meet("a", "Maya C.");
  meet("b", "Maya C.");
  render(<Chat rail={false} alone={false} onTrail={() => {}} names={names} />);
  const written = {
    ...thread("tutor"),
    id: "dm-c",
    kind: "dm" as const,
    name: "Maya C.",
    peerId: "c",
  };
  await act(async () =>
    store.set({ ...store.get(), live: true, peers: ["a", "b"], threads: [written] })
  );
  expect(screen.getByRole("button", { name: /Maya Cruz/ })).toBeInTheDocument();
  await act(async () => screen.getByRole("button", { name: "New chat" }).click());
  for (const name of [/Maya Chen/, /Maya Cole/])
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
});

it("asks nobody to write where only the tutor may", async () => {
  const news = { ...thread("class"), id: "news", kind: "news" as const, name: "Announcements" };
  const row = () => screen.getByRole("button", { name: /Announcements/ });
  await open([news, thread("tutor")]);
  expect(row()).toHaveTextContent("Nothing yet");
  await act(async () => store.set({ ...store.get(), threads: [{ ...news, canPost: true }] }));
  expect(row()).toHaveTextContent("Say hello");
});
