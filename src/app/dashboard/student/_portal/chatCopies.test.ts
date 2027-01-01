// @vitest-environment jsdom
// One copy on the server stands for one message sent here, and only for one that may have arrived.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chat, store } from "./chatStore";
import { connectLive } from "./chatLive";

const pic = vi.hoisted(() => ({ prepare: async (f: File) => f }));
vi.mock("@/lib/chat/photo", () => ({
  PHOTO_ERROR: "Not a picture.",
  preparePhoto: (f: File) => pic.prepare(f),
}));

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let made = 0;
const row = (content: string, photo = false) => ({
  id: crypto.randomUUID(),
  sender_id: "self-c",
  content,
  media_urls: photo ? ["https://s/x.jpg"] : [],
  moderation_status: "approved",
  rejection_message: null,
  created_at: `2027-01-04T15:0${made++ % 10}:00Z`,
  parent_message_id: null,
});
let rows: ReturnType<typeof row>[] = [];
/** The sends on their way, answered by hand. */
let going: { answer(r: Response): void; lose(): void }[] = [];
let uploads: Response[] = [];
let stop: unknown;
let account = 0;

const msgs = () =>
  store
    .get()
    .threads.find((t) => t.id === "tutor")!
    .msgs.map((m) => [m.text || (m.photo ? "photo" : ""), m.state]);
const settle = () => vi.advanceTimersByTimeAsync(10);
const poll = () => vi.advanceTimersByTimeAsync(5000);
const photo = () => new File(["x"], "p.jpg", { type: "image/jpeg" });

beforeEach(async () => {
  vi.useFakeTimers();
  URL.createObjectURL = () => "blob:x";
  rows = [];
  made = 0;
  going = [];
  uploads = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/chat/me")
        return reply({
          selfUuid: "self-c",
          classes: [],
          tutor: { clerkId: "user_tutor_c", name: "Tutor C", here: true },
        });
      if (url === "/api/chat/dm/threads") return reply({ threads: [] });
      if (url.startsWith("/api/chat/dm?")) return reply({ messages: rows });
      if (url === "/api/chat/upload") return uploads.shift() ?? reply({ path: "p" });
      if (url === "/api/chat/dm" && init?.method === "POST")
        return new Promise<Response>((answer, fail) =>
          going.push({ answer, lose: () => fail(new TypeError("Failed to fetch")) })
        );
      return reply({});
    })
  );
  chat.account(`user_c_${++account}`);
  stop = await connectLive();
  chat.opened("tutor");
  await poll();
});
afterEach(() => {
  if (typeof stop === "function") stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("two photos", () => {
  it("one whose upload failed keeps its Not sent when the next one arrives", async () => {
    uploads = [reply({ error: "Too big." }, 400), reply({ path: "p2" })];
    chat.sendPhoto("tutor", photo());
    await settle();
    chat.sendPhoto("tutor", photo());
    await settle();
    rows.push(row("", true));
    going[0].answer(reply({ message: { id: rows[0].id } }, 201));
    await poll();
    await poll();
    expect(msgs().toSorted()).toEqual([
      ["photo", "blocked"],
      ["photo", "sent"],
    ]);
  });
});

describe("two messages with the same words", () => {
  const two = async () => {
    chat.send("tutor", { text: "ok" });
    chat.send("tutor", { text: "ok" });
    await settle();
  };

  it("one arrived: the other stays on its way, and says so when it fails", async () => {
    await two();
    rows.push(row("ok"));
    await poll();
    expect(msgs()).toEqual([
      ["ok", "sent"],
      ["ok", "sending"],
    ]);
    going[0].answer(reply({ message: { id: rows[0].id } }, 201));
    await poll();
    expect(msgs()).toHaveLength(2);
    going[1].lose();
    await poll();
    expect(msgs()).toEqual([
      ["ok", "sent"],
      ["ok", "blocked"],
    ]);
  });

  it("the second arrived and the first was refused: the first comes back and says so", async () => {
    await two();
    rows.push(row("ok"));
    await poll();
    going[0].answer(reply({ error: "Too many messages. Wait a minute." }, 429));
    await settle();
    expect(msgs()).toContainEqual(["ok", "blocked"]);
    going[1].answer(reply({ message: { id: rows[0].id } }, 201));
    await poll();
    await poll();
    expect(msgs().toSorted()).toEqual([
      ["ok", "blocked"],
      ["ok", "sent"],
    ]);
  });

  it("the second's own copy is given to it, and the first is still on its way", async () => {
    await two();
    rows.push(row("ok"));
    await poll();
    going[1].answer(reply({ message: { id: rows[0].id } }, 201));
    await poll();
    expect(msgs().toSorted()).toEqual([
      ["ok", "sending"],
      ["ok", "sent"],
    ]);
    going[0].lose();
    await poll();
    expect(msgs()).toContainEqual(["ok", "blocked"]);
  });

  it("both arrived: two are shown, and nothing is left over", async () => {
    await two();
    rows.push(row("ok"), row("ok"));
    going[0].lose();
    going[1].lose();
    await settle();
    await poll();
    expect(msgs()).toEqual([
      ["ok", "sent"],
      ["ok", "sent"],
    ]);
  });
});

it("a clear refusal is never taken for sent by the same words sent later", async () => {
  chat.send("tutor", { text: "Hi" });
  await settle();
  going[0].answer(reply({ error: "Too many messages. Wait a minute." }, 429));
  await settle();
  rows.push(row("Hi"));
  await poll();
  expect(
    msgs()
      .map((m) => m[1])
      .toSorted()
  ).toEqual(["blocked", "sent"]);
});
