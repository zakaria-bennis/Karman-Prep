// @vitest-environment jsdom
// The student is moved to another class while the chat is open: what was the old class's stays with it.
import { afterEach, expect, it, vi } from "vitest";
import { chat, store } from "./chatStore";
import { connectLive } from "./chatLive";

const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const message = (id: string, content: string, message_type: string, day: string) => ({
  id,
  content,
  media_urls: [],
  created_at: `2026-12-${day}T12:00:00Z`,
  moderation_status: "approved",
  display_name: "Pat K.",
  is_self: false,
  message_type,
});
const ROOMS: Record<string, { talk: object[]; news: object[] }> = {
  old: {
    talk: [message("o1", "Old talk", "cohort_message", "20")],
    news: [message("o2", "Old news", "announcement", "20")],
  },
  new: {
    talk: [message("n1", "New talk", "cohort_message", "10")],
    news: [message("n2", "New news", "announcement", "05")],
  },
};
let classes: { id: string; name: string }[] = [];
let down = false;
let stop: unknown;
const stand = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "https://k.test");
      if (url.pathname === "/api/chat/me") return reply({ selfUuid: "self", classes });
      if (url.pathname === "/api/chat/send") return new Response("{}", { status: 500 });
      if (url.pathname !== "/api/chat/messages" || init?.method === "POST")
        return reply({ threads: [], peers: [] });
      if (down) return new Response("{}", { status: 500 });
      const room = ROOMS[url.searchParams.get("channelId")!];
      // the newest page reaches back to the 8th; announcements are asked for by themselves
      return input.includes("announcement") || input.includes("news")
        ? reply({ messages: room.news, nextBefore: null })
        : reply({ messages: room.talk, nextBefore: "2026-12-08T12:00:00Z~a" });
    })
  );
const texts = (kind: string, channelId: string) =>
  store
    .get()
    .threads.find((t) => t.kind === kind && t.channelId === channelId)
    ?.msgs.map((m) => m.text);

const open = async () => {
  vi.useFakeTimers();
  down = false;
  classes = [{ id: "old", name: "Old class" }];
  stand();
  chat.account("maya");
  stop = await connectLive();
  expect([texts("class", "old"), texts("news", "old")]).toEqual([["Old talk"], ["Old news"]]);
  chat.send("class", { text: "Not sent yet" });
  await vi.advanceTimersByTimeAsync(10);
  expect(texts("class", "old")).toEqual(["Old talk", "Not sent yet"]);
};
afterEach(() => {
  if (typeof stop === "function") stop();
  chat.account(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("the new class shows its own messages and announcements, and nothing of the old one", async () => {
  await open();
  classes = [{ id: "new", name: "New class" }];
  await vi.advanceTimersByTimeAsync(100_000);
  expect([texts("class", "new"), texts("news", "new")]).toEqual([["New talk"], ["New news"]]);
});

it("and nothing of it either while the new class cannot be read", async () => {
  await open();
  classes = [{ id: "new", name: "New class" }];
  down = true;
  await vi.advanceTimersByTimeAsync(100_000);
  expect([texts("class", "new"), texts("news", "new")]).toEqual([[], []]);
  expect(store.get().threads.find((t) => t.channelId === "new")?.loaded).toBe(false);
});

it("a second class beside the first leaves the first its unsent message", async () => {
  await open();
  classes.push({ id: "new", name: "New class" });
  await vi.advanceTimersByTimeAsync(100_000);
  expect(texts("class", "old")).toEqual(["Old talk", "Not sent yet"]);
  expect(texts("class", "new")).toEqual(["New talk"]);
});
