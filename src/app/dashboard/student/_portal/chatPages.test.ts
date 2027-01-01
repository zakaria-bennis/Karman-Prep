// The chat page asks one small question every few seconds and reads the chats only when something changed; it
// holds what it has read and can be asked for earlier messages (chatLive.ts, chatPages.ts).
// @vitest-environment jsdom
vi.mock("@/lib/chat/photo", () => ({
  PHOTO_ERROR: "Not a picture.",
  preparePhoto: async (f: File) => f,
}));
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chat, store } from "./chatStore";
import { connectLive } from "./chatLive";
import { layNewest, layOlder } from "./chatPages";

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (n: number) => new Date(Date.UTC(2027, 0, 1, 12, 0, n)).toISOString();
/** The class's messages on the server, oldest first; every `n` in `news` is an announcement. */
const server = {
  messages: [] as { id: string; created_at: string; message_type: string; [k: string]: unknown }[],
  direct: [] as { id: string; created_at: string; [k: string]: unknown }[],
  news: "1",
  down: false,
  marks: { chat: 0, announcements: 0 },
  asked: [] as string[],
};
const write = (n: number, type = "cohort_message") =>
  server.messages.push({
    id: uuid(n),
    created_at: at(n),
    message_type: type,
    content: `words ${n}`,
    media_urls: [],
    moderation_status: "approved",
    display_name: "Pat K.",
    is_self: false,
  });
const pageOf = <T extends { id: string; created_at: string }>(all: T[], url: string) => {
  const q = new URL(url, "https://k.test").searchParams;
  const limit = Number(q.get("limit"));
  const [from, id] = (q.get("before") ?? "").split("~");
  const rows = all
    .filter((m) => !from || m.created_at < from || (m.created_at === from && m.id < id!))
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    .slice(0, limit);
  const last = rows.at(-1);
  return {
    messages: rows,
    nextBefore: rows.length === limit ? `${last!.created_at}~${last!.id}` : null,
  };
};
const count = (part: string) => server.asked.filter((u) => u.includes(part)).length;
const thread = (kind: string) => store.get().threads.find((t) => t.kind === kind)!;
const words = (kind: string) => thread(kind).msgs.map((m) => m.text);

let stop: (() => void) | null | "failed";
const open = async () => {
  chat.account("user_pages");
  stop = await connectLive();
  server.asked.length = 0;
};
beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(server, { messages: [], direct: [], news: "1", down: false, asked: [] });
  server.marks = { chat: 0, announcements: 0 };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      server.asked.push(url);
      if (server.down) return reply({}, 503);
      if (url === "/api/chat/me")
        return reply({
          selfUuid: "self",
          news: server.news,
          classes: [{ id: "c1", name: "Class" }],
          tutor: { clerkId: "user_t", name: "Jo T.", here: true },
          marks: { c1: server.marks },
        });
      if (url === "/api/chat/presence") return reply({ typing: [], news: server.news });
      if (url.startsWith("/api/chat/messages")) {
        const only = url.includes("only=announcements");
        return reply(
          pageOf(
            server.messages.filter((m) => !only || m.message_type === "announcement"),
            url
          )
        );
      }
      if (url.startsWith("/api/chat/dm?")) return reply(pageOf(server.direct, url));
      if (url === "/api/chat/dm/threads") return reply({ threads: [] });
      return reply({ peers: [] });
    })
  );
});
afterEach(() => {
  if (typeof stop === "function") stop();
  chat.account(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("an open chat page", () => {
  it("asks one small question while nothing happens, and reads nothing", async () => {
    write(1);
    await open();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(count("presence")).toBeGreaterThanOrEqual(9);
    expect(server.asked.length).toBe(count("presence"));
  });

  it("shows a new message within three seconds", async () => {
    await open();
    write(1);
    server.news = "2";
    await vi.advanceTimersByTimeAsync(3000);
    expect(words("class")).toEqual(["words 1"]);
    expect(thread("class").unread).toBe(1);
    const read = count("messages");
    await vi.advanceTimersByTimeAsync(9000);
    expect(count("messages")).toBe(read);
  });

  it("asks a server that does not answer less and less often, and is back by itself", async () => {
    write(1);
    await open();
    server.down = true;
    await vi.advanceTimersByTimeAsync(120_000);
    // it was forty questions, and as many readings of every chat
    expect(count("presence")).toBeLessThanOrEqual(9);
    expect(words("class")).toEqual(["words 1"]);
    server.down = false;
    write(2);
    server.news = "2";
    await vi.advanceTimersByTimeAsync(30_000);
    expect(words("class")).toEqual(["words 1", "words 2"]);
  });

  it("takes a mark off that was read on another device", async () => {
    server.marks = { chat: 4, announcements: 1 };
    await open();
    expect([thread("class").unread, thread("news").unread]).toEqual([4, 1]);
    server.marks = { chat: 0, announcements: 1 };
    await vi.advanceTimersByTimeAsync(66_000);
    expect([thread("class").unread, thread("news").unread]).toEqual([0, 1]);
  });
});

describe("earlier messages", () => {
  it("come a page at a time, each once, also between two of the same instant", async () => {
    for (let n = 1; n <= 200; n++) write(n);
    for (const m of server.messages.slice(118, 122)) m.created_at = at(119);
    await open();
    expect(thread("class").msgs).toHaveLength(80);
    expect(thread("class").more).toBe(true);
    await chat.earlier("class");
    await chat.earlier("class");
    expect(new Set(words("class")).size).toBe(200);
    expect(words("class")).toHaveLength(200);
    expect(words("class")[0]).toBe("words 1");
    expect(thread("class").more).toBe(false);
  });

  it("stay when a new message comes", async () => {
    for (let n = 1; n <= 130; n++) write(n);
    await open();
    await chat.earlier("class");
    write(131);
    server.news = "2";
    await vi.advanceTimersByTimeAsync(3000);
    expect(words("class")).toHaveLength(131);
  });

  it("are begun anew after more was written than one page holds, never with a gap", async () => {
    for (let n = 1; n <= 90; n++) write(n);
    await open();
    for (let n = 91; n <= 200; n++) write(n);
    server.news = "2";
    await vi.advanceTimersByTimeAsync(3000);
    expect(words("class")[0]).toBe("words 121");
    await chat.earlier("class");
    expect(words("class")[0]).toBe("words 41");
  });

  it("say so when they could not be read, and can be asked for again", async () => {
    for (let n = 1; n <= 90; n++) write(n);
    await open();
    server.down = true;
    expect(await chat.earlier("class")).toBe(false);
    server.down = false;
    expect(await chat.earlier("class")).toBe(true);
    expect(words("class")).toHaveLength(90);
  });
});

describe("an announcement", () => {
  it("is there however much the class has written since", async () => {
    write(1, "announcement");
    for (let n = 2; n <= 150; n++) write(n);
    await open();
    expect(words("news")).toEqual(["words 1"]);
    write(151, "announcement");
    server.news = "2";
    await vi.advanceTimersByTimeAsync(3000);
    expect(words("news")).toEqual(["words 1", "words 151"]);
    for (let n = 152; n <= 300; n++) write(n);
    server.news = "3";
    await vi.advanceTimersByTimeAsync(3000);
    expect(words("news")).toEqual(["words 1", "words 151"]);
  });
});

describe("a message that did not send", () => {
  const send = async (upload: () => Response | Error) => {
    const asked = global.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url !== "/api/chat/upload") return asked(url);
        const said = upload();
        if (said instanceof Error) throw said;
        return said;
      })
    );
    await open();
    chat.sendPhoto("class", new File(["x"], "x.txt"));
    await vi.advanceTimersByTimeAsync(10);
    return thread("class").msgs.at(-1)!;
  };
  it("offers no second try with a file that is not a picture, and one when Karman was busy", async () => {
    const wrong = await send(() => reply({ error: "Not a picture." }, 400));
    expect([wrong.state, wrong.note, wrong.again]).toEqual([
      "blocked",
      "Not a picture.",
      undefined,
    ]);
    chat.account(null);
    expect((await send(() => reply({ error: "Busy." }, 503))).again).toBe(true);
  });
  it("says that the person is offline", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const lost = await send(() => new TypeError("Failed to fetch"));
    expect(lost.note).toContain("You're offline");
    expect(lost.again).toBe(true);
    vi.restoreAllMocks();
  });
});

describe("who wrote it", () => {
  it("is known by their account: two of one name are two people", async () => {
    write(1);
    write(2);
    write(3);
    Object.assign(server.messages[0]!, { sender: "user_a" });
    Object.assign(server.messages[1]!, { sender: "user_b" });
    Object.assign(server.messages[2]!, { sender: null, display_name: "Anonymous" });
    await open();
    expect(thread("class").msgs.map((m) => m.from)).toEqual(["user_a", "user_b", "name:Anonymous"]);
  });
});

describe("a student with no class and no tutor now", () => {
  it("still reads the chats they had", async () => {
    const threads = [
      { otherClerkId: "user_old", displayName: "Old T.", lastMessageAt: at(1), unreadCount: 0 },
    ];
    const answer = vi.fn(async (url: string) =>
      reply(
        url === "/api/chat/me"
          ? { selfUuid: "self", classes: [], tutor: null }
          : url === "/api/chat/dm/threads"
            ? { threads }
            : {}
      )
    );
    vi.stubGlobal("fetch", answer);
    await open();
    expect(store.get().threads.map((t) => t.name)).toEqual(["Old T."]);
  });
});

it("lays pages over one another by time, then by id", () => {
  const row = (n: number, second = n) => ({ id: uuid(n), created_at: at(second) });
  const held = { rows: [row(1), row(2, 3), row(3)], more: "x" };
  const page = { rows: [row(4), row(3)], more: `${at(3)}~${uuid(3)}` };
  expect(layNewest(held, page)).toEqual({ rows: [row(1), row(2, 3), row(3), row(4)], more: "x" });
  expect(layNewest({ rows: [row(1)], more: null }, page)).toBeNull();
  expect(layOlder(held, { rows: [row(1), row(0)], more: null })).toEqual({
    rows: [row(0), row(1), row(2, 3), row(3)],
    more: null,
  });
});
