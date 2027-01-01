// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { chat, personOf, store } from "./chatStore";
import { withLocal } from "./chatCopies";
import { connectLive } from "./chatLive";

const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the live chat after it is stopped", () => {
  it("writes nothing from a read that was on its way, once another account has signed in", async () => {
    vi.useFakeTimers();
    let threadsCalls = 0;
    let late: (r: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-a",
            classes: [],
            tutor: { clerkId: "user_tutor_a", name: "Tutor A", here: true },
          });
        if (url === "/api/chat/dm/threads") {
          threadsCalls += 1;
          // the first load answers at once; the next poll's read is still on its way
          if (threadsCalls > 1) return new Promise<Response>((done) => (late = done));
          return reply({ threads: [] });
        }
        return reply({});
      })
    );

    chat.account("user_a");
    const stop = await connectLive();
    expect(typeof stop).toBe("function");
    expect(store.get().live).toBe(true);
    expect(store.get().threads.map((t) => t.id)).toEqual(["tutor"]);

    // the next poll starts its read, then the page lets go and another account signs in
    await vi.advanceTimersByTimeAsync(5000);
    expect(threadsCalls).toBe(2);
    if (typeof stop === "function") stop();
    chat.account("user_b");
    expect(store.get()).toMatchObject({ threads: [], live: false });

    late(reply({ threads: [{ otherClerkId: "user_classmate_a", displayName: "Classmate A" }] }));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get()).toMatchObject({ threads: [], live: false });
    expect(personOf("user_classmate_a")).toBeUndefined();
    expect(personOf("user_tutor_a")).toBeUndefined();
  });
});

describe("a Private student's tutor chat after one failed read (sweep, 2026-12-09)", () => {
  it("reads it again on the next poll, so it never stays on Loading", async () => {
    vi.useFakeTimers();
    let dmCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-c",
            classes: [],
            tutor: { clerkId: "user_tutor_c", name: "Tutor C", here: true },
          });
        // the tutor has written before, so the chat has messages to read when it opens
        if (url === "/api/chat/dm/threads")
          return reply({
            threads: [
              {
                otherClerkId: "user_tutor_c",
                displayName: "Tutor C",
                lastMessageAt: "2026-12-09T12:00:00Z",
                lastMessagePreview: "See you Thursday",
                unreadCount: 0,
              },
            ],
          });
        if (url.startsWith("/api/chat/dm?")) {
          dmCalls += 1;
          // the first read fails, the next one answers
          if (dmCalls === 1) return new Response("{}", { status: 500 });
          return reply({ messages: [] });
        }
        return reply({});
      })
    );
    chat.account("user_c");
    const stop = await connectLive();
    chat.opened("tutor");
    await vi.advanceTimersByTimeAsync(0);
    expect(dmCalls).toBe(1);
    expect(store.get().threads.find((t) => t.id === "tutor")?.loaded).toBeFalsy();

    await vi.advanceTimersByTimeAsync(4000);
    expect(dmCalls).toBe(2);
    expect(store.get().threads.find((t) => t.id === "tutor")?.loaded).toBe(true);
    if (typeof stop === "function") stop();
    chat.account(null);
  });
});

describe("a tutor with Private students only", () => {
  it("has them to write to, without a class and before any chat", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({ selfUuid: "self-t", classes: [], staff: true, tutor: null });
        if (url === "/api/chat/cohort-members")
          return reply({
            peers: [
              { clerkId: "user_private_1", displayName: "Invented One" },
              { clerkId: "user_private_2", displayName: "Invented Two" },
            ],
          });
        if (url === "/api/chat/dm/threads") return reply({ threads: [] });
        return reply({});
      })
    );
    chat.account("user_t");
    const stop = await connectLive();
    expect(store.get().peers).toEqual(["user_private_1", "user_private_2"]);
    if (typeof stop === "function") stop();
    chat.account(null);
  });
});

describe("a pause, on the student's open page", () => {
  it("stays through the next reads, and goes by itself once the tutor has ended it", async () => {
    vi.useFakeTimers();
    let paused = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-p",
            classes: [],
            tutor: { clerkId: "user_tutor_p", name: "Tutor P", here: true },
            paused,
            ...(paused ? { tutorReviews: false } : {}),
          });
        if (url === "/api/chat/dm/threads") return reply({ threads: [] });
        if (url === "/api/chat/dm") {
          paused = true;
          return new Response(
            JSON.stringify({
              rejected: true,
              paused: true,
              tutorReviews: false,
              message: "Paused.",
            }),
            {
              status: 400,
            }
          );
        }
        return reply({});
      })
    );
    chat.account("user_p");
    const stop = await connectLive();
    expect(store.get().paused).toBe(false);
    chat.send("tutor", { text: "the answer is B" });
    await vi.advanceTimersByTimeAsync(0);
    // no tutor of theirs will see it: said by the answer, and by the reads after it
    expect(store.get()).toMatchObject({ paused: true, tutorReviews: false });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(store.get()).toMatchObject({ paused: true, tutorReviews: false });
    paused = false;
    await vi.advanceTimersByTimeAsync(65_000);
    expect(store.get().paused).toBe(false);
    if (typeof stop === "function") stop();
    chat.account(null);
  });
});

describe("the chat's first read when it fails (sweep, 2026-12-09)", () => {
  it("says it failed, so the page never says No chats yet", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "down" }), { status: 500 }))
    );
    chat.account("user_d");
    expect(await connectLive()).toBe("failed");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Load failed");
      })
    );
    expect(await connectLive()).toBe("failed");
    chat.account(null);
  });

  it("is still nothing to show for a student with no class and no tutor", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply({ selfUuid: "self-e", classes: [], tutor: null }))
    );
    chat.account("user_e");
    expect(await connectLive()).toBeNull();
    chat.account(null);
  });
});

describe("the chat keeps steady through a failed read (sweep W9, 2026-12-09)", () => {
  it("keeps the class chat's messages when one read fails, rather than emptying it", async () => {
    vi.useFakeTimers();
    let classCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({ selfUuid: "self-f", classes: [{ id: "c1", name: "Invented class" }] });
        if (url.startsWith("/api/chat/messages?")) {
          classCalls += 1;
          if (classCalls > 1) return new Response("{}", { status: 500 });
          return reply({
            messages: [
              {
                id: "m1",
                content: "Invented hello",
                media_urls: [],
                created_at: "2026-12-09T12:00:00Z",
                moderation_status: "approved",
                display_name: "Pat K.",
                is_self: false,
                message_type: "chat",
              },
            ],
          });
        }
        if (url === "/api/chat/dm/threads") return reply({ threads: [] });
        return reply({});
      })
    );
    chat.account("user_f");
    const stop = await connectLive();
    const talk = () => store.get().threads.find((t) => t.kind === "class")?.msgs.length;
    expect(talk()).toBe(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(classCalls).toBeGreaterThan(1);
    expect(talk()).toBe(1);
    if (typeof stop === "function") stop();
    chat.account(null);
  });

  it("knows the class's tutor by their account", async () => {
    const said = (id: string, from_tutor: boolean) => ({
      id,
      content: id,
      media_urls: [],
      created_at: `2026-12-09T12:00:0${from_tutor ? 1 : 2}Z`,
      moderation_status: "approved",
      display_name: "Invented T.",
      is_self: false,
      message_type: "cohort_message",
      from_tutor,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-t",
            classes: [{ id: "c9", name: "Invented class" }],
            tutor: { clerkId: "user_tutor_t", name: "Invented T.", here: false },
          });
        if (url === "/api/chat/cohort-members")
          return reply({ peers: [{ clerkId: "user_tutor_t", displayName: "Invented T." }] });
        if (url.startsWith("/api/chat/messages?"))
          return reply({ messages: [said("one", true), said("two", false)] });
        if (url === "/api/chat/dm/threads") return reply({ threads: [] });
        return reply({});
      })
    );
    chat.account("user_t");
    const stop = await connectLive();
    const msgs = store.get().threads.find((t) => t.kind === "class")?.msgs ?? [];
    expect(msgs.map((m) => m.from)).toEqual(["user_tutor_t", "name:Invented T."]);
    if (typeof stop === "function") stop();
    chat.account(null);
  });

  it("shows a private chat's last line as the student's own when they sent it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({ selfUuid: "self-g", classes: [{ id: "c2", name: "Invented class" }] });
        if (url === "/api/chat/dm/threads")
          return reply({
            threads: [
              {
                otherClerkId: "user_peer_g",
                displayName: "Sam R.",
                lastMessagePreview: "See you there",
                lastFromMe: true,
                lastMessageAt: "2026-12-09T12:00:00Z",
                unreadCount: 0,
              },
            ],
          });
        return reply({ messages: [] });
      })
    );
    chat.account("user_g");
    const stop = await connectLive();
    const dm = store.get().threads.find((t) => t.id === "dm-user_peer_g");
    expect(dm?.msgs.at(-1)?.from).toBe("me");
    if (typeof stop === "function") stop();
    chat.account(null);
  });

  it("shows it as the other person's when they sent it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({ selfUuid: "self-h", classes: [{ id: "c2", name: "Invented class" }] });
        if (url === "/api/chat/dm/threads")
          return reply({
            threads: [
              {
                otherClerkId: "user_peer_g",
                displayName: "Sam R.",
                lastMessagePreview: "See you there",
                lastFromMe: false,
                lastMessageAt: "2026-12-09T12:00:00Z",
                unreadCount: 0,
              },
            ],
          });
        return reply({ messages: [] });
      })
    );
    chat.account("user_h");
    const stop = await connectLive();
    const dm = store.get().threads.find((t) => t.id === "dm-user_peer_g");
    expect(dm?.msgs.at(-1)?.from).toBe("user_peer_g");
    if (typeof stop === "function") stop();
    chat.account(null);
  });
});

describe("Chat left and opened again while its first read is still on its way", () => {
  /** A tutor with one student who has written; `me` answers when the test says so. */
  const tutorWith = (me: () => Promise<unknown>, sent: unknown[] = []) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/chat/me") {
          await me();
          return reply({ selfUuid: "self-t", classes: [], staff: true, tutor: null });
        }
        if (url === "/api/chat/dm/threads")
          return reply({
            threads: [
              {
                otherClerkId: "user_student",
                displayName: "Ana D.",
                lastMessagePreview: "Thanks!",
                lastMessageAt: "2026-12-20T10:00:00Z",
                unreadCount: 0,
              },
            ],
          });
        if (url === "/api/chat/dm" && init?.method === "POST") {
          sent.push(JSON.parse(String(init.body)));
          return reply({});
        }
        return reply({ messages: [] });
      })
    );

  it("sends through the page that is open: the one that was left never takes the link", async () => {
    const waiting: (() => void)[] = [];
    const sent: unknown[] = [];
    tutorWith(() => new Promise<void>((go) => waiting.push(go)), sent);
    chat.account("user_tutor");
    let left = false;
    const first = connectLive(() => left);
    left = true;
    const second = connectLive();
    // the open page's read answers before the one that was left
    waiting[1]();
    const stop = await second;
    waiting[0]();
    expect(await first).toBeNull();

    chat.send("dm-user_student", { text: "See you Saturday" });
    await vi.waitFor(() =>
      expect(sent).toMatchObject([{ recipientId: "user_student", content: "See you Saturday" }])
    );
    if (typeof stop === "function") stop();
  });

  it("keeps a chat begun here when the page connects again", async () => {
    tutorWith(async () => {});
    chat.account("user_tutor_2");
    const stop = await connectLive();
    const id = chat.open("user_new_student");
    if (typeof stop === "function") stop();
    const again = await connectLive();
    expect(store.get().threads.map((t) => t.id)).toContain(id);
    if (typeof again === "function") again();
  });

  it("sends nothing, and answers nothing, while a live chat has no connection", async () => {
    tutorWith(async () => {});
    chat.account("user_tutor_3");
    const stop = await connectLive();
    if (typeof stop === "function") stop();
    vi.useFakeTimers();
    const before = store.get().threads;
    chat.send("dm-user_student", { text: "Hello?" });
    await vi.advanceTimersByTimeAsync(5000);
    expect(store.get().threads).toEqual(before);
  });
});

describe("a message sent with the connection down", () => {
  it("says so in plain words, never the browser's own", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-d",
            classes: [],
            tutor: { clerkId: "user_tutor_d", name: "Tutor D", here: true },
          });
        if (init?.method === "POST") throw new TypeError("Failed to fetch");
        return reply({ threads: [], messages: [] });
      })
    );
    chat.account("user_d");
    const stop = await connectLive();
    chat.send("tutor", { text: "Hello" });
    await vi.waitFor(() =>
      expect(store.get().threads[0].msgs.at(-1)).toMatchObject({
        text: "Hello",
        state: "blocked",
        note: "That didn't send. Try again in a minute.",
      })
    );
    if (typeof stop === "function") stop();
  });
});

describe("a message the check stopped", () => {
  it("is shown once, though the server keeps a copy of its own", async () => {
    let stopped = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/chat/me")
          return reply({ selfUuid: "self-s", classes: [], staff: true, tutor: null });
        if (url === "/api/chat/dm/threads")
          return reply({
            threads: [
              {
                otherClerkId: "user_student",
                displayName: "Ana D.",
                lastMessagePreview: "Thanks!",
                lastMessageAt: stopped ? "2026-12-21T10:00:00Z" : "2026-12-20T10:00:00Z",
                unreadCount: 0,
              },
            ],
          });
        if (url === "/api/chat/dm" && init?.method === "POST") {
          stopped = true;
          return new Response(JSON.stringify({ rejected: true, message: "Try that again." }), {
            status: 400,
          });
        }
        if (url.startsWith("/api/chat/dm?"))
          return reply({
            messages: stopped
              ? [
                  {
                    id: "5c4001ed-0000-4000-8000-000000000001",
                    sender_id: "self-s",
                    content: "Call me",
                    media_urls: [],
                    moderation_status: "rejected",
                    rejection_message: "Try that again.",
                    created_at: new Date().toISOString(),
                    parent_message_id: null,
                  },
                ]
              : [],
          });
        return reply({});
      })
    );
    chat.account("user_tutor_4");
    vi.useFakeTimers();
    const stop = await connectLive();
    chat.opened("dm-user_student");
    chat.send("dm-user_student", { text: "Call me" });
    await vi.advanceTimersByTimeAsync(5100);
    const msgs = store.get().threads.find((t) => t.id === "dm-user_student")?.msgs ?? [];
    expect(msgs.map((m) => [m.text, m.state, m.note])).toEqual([
      ["Call me", "blocked", "Try that again."],
    ]);
    if (typeof stop === "function") stop();
  });
});

describe("what is written while a chat is open", () => {
  /** A tutor with a class and one student; `write` adds a message in both. */
  const open = async (id: string) => {
    vi.useFakeTimers();
    const told: string[] = [];
    let n = 1;
    let unreadCount = 0;
    let newest = 1;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-r",
            classes: [{ id: "c1", name: "A class" }],
            staff: true,
          });
        if (url.startsWith("/api/chat/messages?"))
          return reply({
            messages: Array.from({ length: n }, (_, i) => ({
              id: `r${i}`,
              content: "Hello",
              media_urls: [],
              created_at: `2026-12-20T10:0${i}:00Z`,
              moderation_status: "approved",
              display_name: "Ana D.",
              is_self: false,
              message_type: "chat",
            })),
          });
        if (url === "/api/chat/dm/threads")
          return reply({
            threads: [
              {
                otherClerkId: "user_ana",
                displayName: "Ana D.",
                lastMessagePreview: "Hello",
                lastMessageAt: `2026-12-20T10:0${newest}:00Z`,
                unreadCount,
              },
            ],
          });
        if (url === "/api/chat/read" || url === "/api/chat/dm/read") told.push(url);
        return reply({});
      })
    );
    chat.account(`user_r_${id}`);
    const stop = await connectLive();
    const leave = chat.opened(id);
    const poll = () => vi.advanceTimersByTimeAsync(4000);
    return {
      told,
      leave,
      poll,
      /** A message held for review is let through: older than the newest one. */
      letThrough: () => {
        unreadCount += 1;
        return poll();
      },
      write: () => {
        n += 1;
        newest += 1;
        unreadCount += 1;
        return poll();
      },
      end: () => {
        if (typeof stop === "function") stop();
        chat.account(null);
      },
    };
  };

  it.each([
    ["the class chat", "class", "/api/chat/read"],
    ["a private chat", "dm-user_ana", "/api/chat/dm/read"],
  ])("%s: it is marked read once for each new message, not on every read", async (_, id, url) => {
    const { told, write, poll, end } = await open(id);
    await poll();
    expect(told).toEqual([]);
    await write();
    expect(told).toEqual([url]);
    // one the server leaves unread (held for review) is not asked about again and again
    await poll();
    await poll();
    expect(told).toEqual([url]);
    await write();
    expect(told).toEqual([url, url]);
    end();
  });

  it("a private chat: one let through after a newer one is marked read too, once", async () => {
    const { told, letThrough, poll, end } = await open("dm-user_ana");
    await poll();
    expect(told).toEqual([]);
    await letThrough();
    expect(told).toEqual(["/api/chat/dm/read"]);
    await poll();
    expect(told).toEqual(["/api/chat/dm/read"]);
    end();
  });

  it("a chat gone back from shows what comes next as unread", async () => {
    const { told, leave, write, end } = await open("dm-user_ana");
    leave?.();
    await write();
    expect(store.get().threads.find((t) => t.id === "dm-user_ana")?.unread).toBe(1);
    expect(told).toEqual([]);
    end();
  });
});

describe("a message whose answer was lost on the way back", () => {
  it("is shown once, when the server turns out to have it", async () => {
    vi.useFakeTimers();
    const old = {
      id: "11111111-1111-4111-8111-111111111111",
      sender_id: "self-b",
      content: "ok",
      media_urls: [],
      moderation_status: "approved",
      rejection_message: null,
      created_at: "2027-01-04T15:00:00Z",
      parent_message_id: null,
    };
    const rows = [old];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/chat/me")
          return reply({
            selfUuid: "self-b",
            classes: [],
            tutor: { clerkId: "user_tutor_b", name: "Tutor B", here: true },
          });
        if (url === "/api/chat/dm/threads") return reply({ threads: [] });
        if (url.startsWith("/api/chat/dm?")) return reply({ messages: rows });
        if (url === "/api/chat/dm" && init?.method === "POST") {
          // saved, and then the line drops. The device's clock is hours ahead of the server's
          rows.push({ ...old, id: "22222222-2222-4222-8222-222222222222" });
          throw new TypeError("Failed to fetch");
        }
        return reply({});
      })
    );
    chat.account("user_b");
    const stop = await connectLive();
    chat.opened("tutor");
    await vi.advanceTimersByTimeAsync(5100);
    const msgs = () => store.get().threads.find((t) => t.id === "tutor")!.msgs;
    expect(msgs().map((m) => m.text)).toEqual(["ok"]);
    chat.send("tutor", { text: "ok" });
    await vi.advanceTimersByTimeAsync(10);
    expect(msgs().map((m) => m.state)).toEqual(["sent", "blocked"]);
    await vi.advanceTimersByTimeAsync(5100);
    expect(msgs().map((m) => m.state)).toEqual(["sent", "sent"]);
    if (typeof stop === "function") stop();
  });

  it("keeps one that never arrived", () => {
    const here = {
      id: "m9",
      from: "me",
      at: 1,
      text: "hi",
      reactions: {},
      state: "blocked" as const,
    };
    const theirs = { id: "x", from: "them", at: 2, text: "hi", reactions: {} };
    expect(withLocal([theirs], [here]).map((m) => m.id)).toEqual(["x", "m9"]);
  });
});
