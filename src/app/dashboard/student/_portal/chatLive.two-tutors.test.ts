// @vitest-environment jsdom
// A student with a class and a Private tutor of their own sees both tutors' chats as such, before anybody wrote.
import { afterEach, expect, it, vi } from "vitest";
import { chat, personOf, store } from "./chatStore";
import { connectLive } from "./chatLive";

const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
afterEach(() => vi.unstubAllGlobals());

const chatsWith = async (threads: object[]) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/chat/me"
        ? reply({
            selfUuid: "self",
            classes: [],
            paused: true,
            tutor: { clerkId: "u_class", name: "Dana L.", here: false },
            privateTutor: { clerkId: "u_own", name: "Sam K.", here: true },
          })
        : reply({ threads })
    )
  );
  chat.account("maya");
  const stop = await connectLive();
  const found = { ...store.get(), person: personOf("u_own") };
  if (typeof stop === "function") stop();
  chat.account(null);
  return found;
};

it("the Private tutor has a tutor's chat to begin in, with where they are", async () => {
  const { threads, presence, person } = await chatsWith([]);
  expect(threads).toMatchObject([
    { id: "tutor", kind: "tutor", name: "Dana L." },
    {
      id: "private-tutor",
      kind: "tutor",
      name: "Sam K.",
      peerId: "u_own",
      presence: "online",
    },
  ]);
  // a parent can read both, the Private one's from the day the class ends: nothing takes the line that says so away
  expect(threads[1]).not.toHaveProperty("parentReads");
  expect(presence).toBe("offline");
  expect(person?.role).toBe("tutor");
});

it("once they wrote, it is that same chat and not a classmate's beside it", async () => {
  const { threads } = await chatsWith([
    {
      otherClerkId: "u_own",
      displayName: "Sam K.",
      lastMessageAt: "2027-01-01T10:00:00Z",
      lastMessagePreview: "Hello",
      unreadCount: 1,
    },
  ]);
  expect(threads.map((x) => x.kind)).toEqual(["tutor", "tutor"]);
  expect(threads[1]).toMatchObject({ unread: 1, peerId: "u_own" });
});

it("the assistant's answer is the assistant's in the list, not the tutor's nor one's own", async () => {
  const last = {
    otherClerkId: "u_own",
    displayName: "Sam K.",
    lastMessageAt: "2027-01-01T10:00:00Z",
    lastMessagePreview: "I'm Karman's automated assistant",
    unreadCount: 0,
  };
  const from = async (more: object) =>
    (await chatsWith([{ ...last, ...more }])).threads[1].msgs.at(-1)?.from;
  expect(await from({ lastFromMe: false, lastFromAssistant: true })).toBe("assistant");
  expect(await from({ lastFromMe: true })).toBe("me");
  expect(await from({ lastFromMe: false })).toBe("u_own");
});
