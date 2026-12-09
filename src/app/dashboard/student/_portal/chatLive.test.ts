// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { chat, personOf, store } from "./chatStore";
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
