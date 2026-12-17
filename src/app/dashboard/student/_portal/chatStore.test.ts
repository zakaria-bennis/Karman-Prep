import { describe, expect, it } from "vitest";
import { chat, meet, personOf, store } from "./chatStore";

describe("chat store and the signed-in account", () => {
  it("lets go of one account's chats and names when another signs in, and keeps them otherwise", () => {
    chat.account("user_a");
    meet("user_classmate", "A classmate");
    store.set({ live: true, peers: ["user_classmate"] });
    const threads = store.get().threads;

    chat.account("user_a");
    expect(store.get().threads).toBe(threads);
    expect(personOf("user_classmate")?.name).toBe("A classmate");

    chat.account("user_b");
    expect(store.get()).toMatchObject({ threads: [], peers: [], live: false });
    expect(personOf("user_classmate")).toBeUndefined();
    // the made-up people of the design page stay
    expect(personOf("tutor")).toBeDefined();
  });
});
