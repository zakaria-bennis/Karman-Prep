// @vitest-environment jsdom
// "Send again" under a message that didn't send: the same message, once, photo included, and never twice. The
// server here keeps one message for one key, as the real one does (lib/chat/idempotency.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chat, store } from "./chatStore";
import { connectLive } from "./chatLive";
import { UNCHECKED } from "@/lib/moderation/unchecked";

vi.mock("@/lib/chat/photo", () => ({
  PHOTO_ERROR: "Not a picture.",
  preparePhoto: async (f: File) => f,
}));

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Sent = { content: string; mediaUrls: string[]; sendKey: string; parentMessageId?: string };
type Row = {
  id: string;
  content: string;
  media_urls: string[];
  moderation_status: string;
  rejection_message: string | null;
};
/** What the server holds, by the key each came with. */
let kept: Map<string, Row>;
/** Every send that reached it. */
let posts: Sent[];
/** Every send that left the page. */
let tried: Sent[];
/** What happens to each send in turn: kept and answered; kept with its answer lost; lost on the way;
 *  refused; stopped by the check; kept but not sent, the check being out of reach; or waiting until it is let go. */
type Fate = "unchecked" | "ok" | "answer lost" | "lost" | "refused" | "stopped" | "wait";
let fates: Fate[];
let release: (() => void) | null;
let uploads: number;
let uploadFails: boolean;
let stop: unknown;
let account = 0;

const held = (b: Sent, status: string): Row => ({
  id: crypto.randomUUID(),
  content: b.content,
  media_urls: b.mediaUrls.map((path) => `https://s/chat-media/${path}?token=1`),
  moderation_status: status,
  rejection_message: null,
});
/** Rows of messages the check could not be reached for. */
let down: Row[];
const keep = (b: Sent, status = "approved") => {
  if (!kept.has(b.sendKey)) kept.set(b.sendKey, held(b, status));
  return kept.get(b.sendKey)!;
};
async function send(b: Sent) {
  const fate = fates.shift() ?? "ok";
  tried.push(b);
  if (fate === "lost") throw new TypeError("Failed to fetch");
  posts.push(b);
  if (fate === "wait") await new Promise<void>((go) => (release = go));
  if (fate === "refused") return reply({ error: "Too many messages. Wait a minute." }, 429);
  if (fate === "stopped") {
    keep(b, "rejected");
    return reply({ rejected: true, message: "Not sent." }, 400);
  }
  if (fate === "unchecked") {
    down.push({ ...held(b, "rejected"), rejection_message: UNCHECKED });
    return reply({ rejected: true, message: UNCHECKED }, 400);
  }
  const row = keep(b);
  if (fate === "answer lost") throw new TypeError("Failed to fetch");
  return reply({ message: { id: row.id } }, 201);
}
const rows = () =>
  [...down, ...kept.values()].map((r, i) => ({
    ...r,
    sender_id: "self-a",
    is_self: true,
    display_name: "Me",
    message_type: "cohort_message",
    created_at: `2027-01-04T15:0${i}:00Z`,
    parent_message_id: null,
  }));

let where = "tutor";
const msgs = () => store.get().threads.find((t) => t.id === where)!.msgs;
const states = () => msgs().map((m) => [m.text || (m.photo ? "photo" : ""), m.state, !!m.again]);
const settle = () => vi.advanceTimersByTimeAsync(10);
const poll = () => vi.advanceTimersByTimeAsync(5000);
const again = () => chat.again(where, msgs().find((m) => m.again)!.id);

beforeEach(() => {
  vi.useFakeTimers();
  URL.createObjectURL = () => "blob:x";
  kept = new Map();
  down = [];
  posts = [];
  tried = [];
  fates = [];
  release = null;
  uploads = 0;
  uploadFails = false;
});
afterEach(() => {
  if (typeof stop === "function") stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each(["one to one", "class chat"])("%s", (kind) => {
  const isClass = kind === "class chat";
  beforeEach(async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-a",
            classes: isClass ? [{ id: "room", name: "Class chat" }] : [],
            tutor: isClass ? null : { clerkId: "user_tutor_a", name: "Tutor A", here: true },
          });
        if (url === "/api/chat/dm/threads") return reply({ threads: [] });
        if (url.startsWith("/api/chat/dm?") || url.startsWith("/api/chat/messages?"))
          return reply({ messages: rows() });
        if (url === "/api/chat/upload")
          return uploadFails
            ? reply({ error: "The photo could not be uploaded." }, 503)
            : reply({ path: `photo-${++uploads}` });
        if (["/api/chat/dm", "/api/chat/send"].includes(url) && init?.method === "POST")
          return send(JSON.parse(String(init.body)));
        return reply({});
      })
    );
    chat.account(`user_a_${++account}`);
    stop = await connectLive();
    where = isClass ? store.get().threads.find((t) => t.kind === "class")!.id : "tutor";
    chat.opened(where);
    await poll();
  });

  it("sends the same message once, and it is then an ordinary one", async () => {
    fates = ["lost"];
    chat.send(where, { text: "Hi" });
    await settle();
    expect(states()).toEqual([["Hi", "blocked", true]]);
    again();
    expect(states()).toEqual([["Hi", "sending", false]]);
    await poll();
    expect(states()).toEqual([["Hi", "sent", false]]);
    expect(posts.map((p) => p.content)).toEqual(["Hi"]);
  });

  it("waits while it is sending: pressed twice, it goes once", async () => {
    fates = ["refused", "wait"];
    chat.send(where, { text: "Hi" });
    await settle();
    const { id } = msgs()[0]!;
    chat.again(where, id);
    chat.again(where, id);
    await poll();
    chat.again(where, id);
    await poll();
    expect(posts).toHaveLength(2);
    expect(states()).toEqual([["Hi", "sending", false]]);
    release!();
    await poll();
    expect(states()).toEqual([["Hi", "sent", false]]);
    expect(kept.size).toBe(1);
  });

  it("stays there when it fails again, and still works after that", async () => {
    fates = ["lost", "refused", "lost", "ok"];
    chat.send(where, { text: "Hi" });
    for (let i = 0; i < 3; i++) {
      await poll();
      expect(states()).toEqual([["Hi", "blocked", true]]);
      again();
    }
    await poll();
    expect(states()).toEqual([["Hi", "sent", false]]);
    expect(kept.size).toBe(1);
  });

  it("does not send one that had arrived after all: it is found in the chat", async () => {
    fates = ["answer lost"];
    chat.send(where, { text: "Hi" });
    await settle();
    again();
    await poll();
    expect(states()).toEqual([["Hi", "sent", false]]);
    expect(posts).toHaveLength(1);
  });

  it("one that arrives late, after the chat was read, is still kept once", async () => {
    fates = ["lost", "ok"];
    chat.send(where, { text: "Hi" });
    await settle();
    again();
    await poll();
    // the first try reaches the server only now, with the same key
    keep(tried[0]!);
    await poll();
    expect(tried).toHaveLength(2);
    expect(kept.size).toBe(1);
    expect(states()).toEqual([["Hi", "sent", false]]);
  });

  it("a photo goes again as the same photo, uploaded once", async () => {
    fates = ["refused", "ok"];
    chat.sendPhoto(where, new File(["x"], "p.jpg", { type: "image/jpeg" }));
    await settle();
    expect(states()).toEqual([["photo", "blocked", true]]);
    again();
    await poll();
    expect(states()).toEqual([["photo", "sent", false]]);
    expect(posts.map((p) => p.mediaUrls)).toEqual([["photo-1"], ["photo-1"]]);
    expect(posts[0]!.sendKey).toBe(posts[1]!.sendKey);
  });

  it("a photo whose upload failed is uploaded when it is sent again", async () => {
    uploadFails = true;
    chat.sendPhoto(where, new File(["x"], "p.jpg", { type: "image/jpeg" }));
    await settle();
    expect(states()).toEqual([["photo", "blocked", true]]);
    uploadFails = false;
    again();
    await poll();
    expect(states()).toEqual([["photo", "sent", false]]);
    expect(posts).toHaveLength(1);
  });

  it("one refused is not taken for the same words sent after it", async () => {
    fates = ["refused", "ok", "wait"];
    chat.send(where, { text: "ok" });
    await settle();
    chat.send(where, { text: "ok" });
    await poll();
    again();
    await poll();
    expect(states().toSorted()).toEqual([
      ["ok", "sending", false],
      ["ok", "sent", false],
    ]);
    release!();
    await poll();
    expect(kept.size).toBe(2);
    expect(states()).toEqual([
      ["ok", "sent", false],
      ["ok", "sent", false],
    ]);
  });

  it("one the check stopped is not offered again", async () => {
    fates = ["stopped"];
    chat.send(where, { text: "Hi" });
    await settle();
    expect(states()).toEqual([["Hi", "blocked", false]]);
    chat.again(where, msgs()[0]!.id);
    await poll();
    expect(posts).toHaveLength(1);
  });

  it("one the check could not be reached for goes again, and its first try is not left beside it", async () => {
    fates = ["unchecked", "unchecked", "ok"];
    chat.sendPhoto(where, new File(["x"], "p.jpg", { type: "image/jpeg" }));
    for (let i = 0; i < 2; i++) {
      await poll();
      await poll();
      expect(states()).toEqual([["photo", "blocked", true]]);
      again();
    }
    await poll();
    await poll();
    expect(states()).toEqual([["photo", "sent", false]]);
    expect(kept.size).toBe(1);
  });

  const reopened = async () => {
    (stop as () => void)();
    chat.account(`user_a_${++account}`);
    stop = await connectLive();
    chat.opened(where);
    await poll();
  };

  it("and still can after the page was opened again, once", async () => {
    fates = ["unchecked", "wait"];
    chat.send(where, { text: "Before" });
    await poll();
    await reopened();
    expect(states()).toEqual([["Before", "blocked", true]]);
    again();
    await poll();
    expect(states()).toEqual([["Before", "sending", false]]);
    release!();
    await poll();
    expect(states()).toEqual([["Before", "sent", false]]);
    await reopened();
    expect(states()).toEqual([["Before", "sent", false]]);
    expect(kept.size).toBe(1);
  });

  it("tried any number of times, it stands there once when the page is opened again", async () => {
    fates = ["unchecked", "unchecked", "unchecked", "unchecked", "ok"];
    chat.send(where, { text: "Hi" });
    await poll();
    for (let tries = 2; tries <= 4; tries++) {
      again();
      await poll();
      expect(down).toHaveLength(tries);
      expect(states()).toEqual([["Hi", "blocked", true]]);
      await reopened();
      expect(states()).toEqual([["Hi", "blocked", true]]);
    }
    again();
    await poll();
    await reopened();
    expect(states()).toEqual([["Hi", "sent", false]]);
    expect(kept.size).toBe(1);
  });

  it("sent at the second try, or stopped at it, none of the first is left", async () => {
    fates = ["unchecked", "ok"];
    chat.send(where, { text: "Hi" });
    await poll();
    again();
    await poll();
    await reopened();
    expect(states()).toEqual([["Hi", "sent", false]]);

    fates = ["unchecked", "stopped"];
    chat.send(where, { text: "Bad" });
    await poll();
    again();
    await poll();
    await reopened();
    expect(states()).toEqual([
      ["Hi", "sent", false],
      ["Bad", "blocked", false],
    ]);
  });

  it("two that are not the same both wait to be sent again", async () => {
    fates = ["unchecked", "unchecked"];
    chat.send(where, { text: "One" });
    await poll();
    chat.send(where, { text: "Two" });
    await poll();
    await reopened();
    expect(states()).toEqual([
      ["One", "blocked", true],
      ["Two", "blocked", true],
    ]);
  });

  it("sent again from another tab, it is not sent from this one", async () => {
    fates = ["unchecked"];
    chat.send(where, { text: "Hi" });
    await poll();
    await reopened();
    keep({ ...posts[0]!, sendKey: "the other tab's" });
    again();
    await poll();
    expect(states()).toEqual([["Hi", "sent", false]]);
    expect(posts).toHaveLength(1);
  });

  it("one that fails after the chat was left says so, and can be sent again on the way back", async () => {
    uploadFails = true;
    chat.sendPhoto(where, new File(["x"], "p.jpg", { type: "image/jpeg" }));
    (stop as () => void)();
    await settle();
    expect(states()).toEqual([["photo", "blocked", true]]);
    uploadFails = false;
    stop = await connectLive();
    await poll();
    again();
    await poll();
    expect(states()).toEqual([["photo", "sent", false]]);
    expect(kept.size).toBe(1);
  });
});
