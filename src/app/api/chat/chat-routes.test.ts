// What the chat's own routes tell whom: a held message, a tutor who has left, a reply and a picture.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  as: "",
  checked: vi.fn(),
  /** The table whose reads fail. */
  down: "",
  made: vi.fn(async () => false),
  /** What the check says of a message. */
  outcome: { decision: "approved" } as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: () => {},
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.as }) }));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => null }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/chat/provisioning", () => ({ ensureClassChats: t.made }));
vi.mock("@/lib/chat-assistant/answer", () => ({
  answerInTutorChat: async () => {},
  assistantAnswersNow: () => false,
}));
// a purchase that is off here is a paused one: Stripe says its charge was not given back
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    checkout: {
      sessions: {
        retrieve: async () => ({
          payment_intent: { latest_charge: { refunded: false, amount: 9500, amount_refunded: 0 } },
        }),
      },
    },
  },
}));
vi.mock("@/lib/moderation/pipeline", () => ({
  moderateMessage: async (m: { mediaUrls: string[]; staff: Promise<boolean> }) => {
    await m.staff;
    t.checked(m.mediaUrls);
    return t.outcome;
  },
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const storage = {
    from: () => ({
      createSignedUrls: async (paths: string[]) => ({
        data: paths.map((path) => ({ path, signedUrl: `https://signed/${path}`, error: null })),
        error: null,
      }),
    }),
  };
  return {
    createAdminClient: () =>
      Object.assign(memorySupabase(t.tables, { fails: (table) => table === t.down }).client, {
        storage,
      }),
  };
});
import { GET as members } from "./cohort-members/route";
import { GET as readDms, POST as sendDm } from "./dm/route";
import { POST as markRead } from "./dm/read/route";
import { GET as threads } from "./dm/threads/route";
import { GET as me } from "./me/route";
import { POST as presence } from "./presence/route";
import { POST as react } from "./react/route";
import { POST as sendToClass } from "./send/route";
import { INTEGRITY_REJECTION_MESSAGE, UNCHECKED } from "@/lib/moderation/unchecked";
import { pausedForAdmin } from "@/lib/chat/pause";
import { pausedWords, warningWords } from "@/lib/chat/standing-words";
import { isStudentInCohort } from "@/lib/supabase/queries/chat";

const M = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const dm = (n: number, from: string, to: string, over: Record<string, unknown> = {}) => ({
  id: M(n),
  sender_id: from,
  recipient_id: to,
  cohort_id: "class",
  content: `message ${n}`,
  media_urls: [],
  moderation_status: "approved",
  rejection_message: null,
  read_at: null,
  created_at: `2026-12-2${n}T10:00:00Z`,
  ...over,
});
const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  first_name: id,
  last_name: "Lee",
  email: `${id}@example.com`,
});

beforeEach(() => {
  t.checked.mockReset();
  t.made.mockClear();
  t.down = "";
  t.outcome = { decision: "approved" };
  t.tables = {
    users: [
      person("maya", "student"),
      person("ana", "student"),
      person("omar", "student"),
      person("tutor", "tutor"),
      person("own", "tutor"),
    ],
    cohorts: [{ id: "class", tutor_user_id: "tutor" }],
    cohort_members: ["maya", "ana"].map((user_id) => ({
      user_id,
      cohort_id: "class",
      left_at: null,
      joined_at: "2026-12-01",
    })),
    // a Private student, in no class
    tutor_assignments: [
      { id: "a1", tutor_user_id: "own", student_user_id: "omar", ended_at: null },
    ],
    direct_messages: [],
    chat_channels: [
      { id: "room", cohort_id: "class", channel_type: "cohort_chat", display_name: "C" },
    ],
    chat_reactions: [],
    chat_standing: [],
    chat_presence: [],
    chat_messages: [],
    chat_channel_reads: [],
  };
});

const listOf = async (who: string) => {
  t.as = `c_${who}`;
  const body = (await (await threads()).json()) as {
    threads: { otherClerkId: string; unreadCount: number; lastMessagePreview: string | null }[];
  };
  return body.threads;
};
const chatOf = async (who: string, withWhom: string) => {
  t.as = `c_${who}`;
  const res = await readDms(new NextRequest(`https://k.test/api/chat/dm?withUserId=c_${withWhom}`));
  return ((await res.json()) as { messages: { id: string; media_urls: string[] }[] }).messages;
};
const post = (body: unknown) =>
  new NextRequest("https://k.test/api", { method: "POST", body: JSON.stringify(body) });

describe("a private message held for review", () => {
  it("gives a classmate no chat, and leaves no mark in one they have", async () => {
    t.tables.direct_messages = [dm(1, "maya", "ana", { moderation_status: "flagged" })];
    expect(await listOf("ana")).toEqual([]);
    t.tables.direct_messages.push(dm(2, "maya", "ana"));
    t.tables.direct_messages.push(dm(3, "maya", "ana", { moderation_status: "flagged" }));
    expect(await listOf("ana")).toMatchObject([
      { unreadCount: 1, lastMessagePreview: "message 2" },
    ]);
    // its sender still has it
    expect(await listOf("maya")).toMatchObject([{ lastMessagePreview: "message 3" }]);
  });

  it("is known to the student's tutor, in a class or in Private", async () => {
    t.tables.direct_messages = [
      dm(1, "maya", "tutor", { moderation_status: "flagged" }),
      dm(2, "omar", "own", { moderation_status: "flagged", cohort_id: null }),
    ];
    expect(await listOf("tutor")).toMatchObject([{ otherClerkId: "c_maya", unreadCount: 1 }]);
    expect(await listOf("own")).toMatchObject([{ otherClerkId: "c_omar", unreadCount: 1 }]);
    expect(await chatOf("own", "omar")).toHaveLength(1);
    // not once they have left
    t.tables.users.find((u) => u.id === "own")!.role = "student";
    expect(await listOf("own")).toEqual([]);
    expect(await chatOf("own", "omar")).toEqual([]);
  });

  it("is still new to the other person once it is let through", async () => {
    t.tables.direct_messages = [
      dm(1, "maya", "ana"),
      dm(2, "maya", "ana", { moderation_status: "flagged" }),
    ];
    t.as = "c_ana";
    expect((await markRead(post({ withClerkId: "c_maya" }))).status).toBe(200);
    expect(t.tables.direct_messages.map((m) => m.read_at !== null)).toEqual([true, false]);
  });
});

describe("the assistant's answer, written under the tutor's account", () => {
  it("is not the tutor's own in the list, and the student's message stays unread", async () => {
    t.tables.direct_messages = [
      dm(1, "omar", "own", { cohort_id: null }),
      dm(2, "own", "omar", { cohort_id: null, from_assistant: true }),
    ];
    const line = { lastMessagePreview: "message 2", lastFromMe: false, lastFromAssistant: true };
    expect(await listOf("own")).toMatchObject([{ ...line, unreadCount: 1 }]);
    expect(await listOf("omar")).toMatchObject([line]);
    t.tables.direct_messages.push(dm(3, "own", "omar", { cohort_id: null }));
    const [now] = await listOf("own");
    expect(now).toMatchObject({ lastFromMe: true });
    expect(now).not.toHaveProperty("lastFromAssistant");
  });
});

describe("a picture in a private message", () => {
  const send = async (over: Record<string, unknown>) => {
    t.as = "c_maya";
    return sendDm(post({ recipientId: "c_ana", ...over }));
  };

  it("is kept by its path, checked by a link, and opened afresh for whoever reads it", async () => {
    expect((await send({ mediaUrls: ["c_maya/a.jpg"] })).status).toBe(201);
    expect(t.checked).toHaveBeenCalledWith(["https://signed/c_maya/a.jpg"]);
    expect(t.tables.direct_messages[0].media_urls).toEqual(["c_maya/a.jpg"]);
    expect((await chatOf("ana", "maya"))[0].media_urls).toEqual(["https://signed/c_maya/a.jpg"]);
  });

  it("must be the sender's own", async () => {
    expect((await send({ mediaUrls: ["c_omar/a.jpg"] })).status).toBe(400);
    expect(t.tables.direct_messages).toEqual([]);
  });

  it("a reply answers a message of the same chat only", async () => {
    t.tables.direct_messages = [dm(1, "ana", "maya"), dm(2, "omar", "own")];
    expect((await send({ content: "yes", parentMessageId: M(1) })).status).toBe(201);
    expect((await send({ content: "yes!", parentMessageId: M(2) })).status).toBe(400);
    expect((await send({ content: "yes?", parentMessageId: M(9) })).status).toBe(400);
  });
});

describe("a tutor who has left", () => {
  beforeEach(() => {
    for (const u of t.tables.users) if (u.role === "tutor") u.role = "student";
  });

  it("has no classes and nobody to write to", async () => {
    for (const who of ["tutor", "own"]) {
      t.as = `c_${who}`;
      expect(await (await me()).json()).toMatchObject({ staff: false, classes: [] });
      expect(await (await members()).json()).toEqual({ peers: [] });
    }
  });

  it("keeps none of their students' chats, and the students keep theirs", async () => {
    t.tables.direct_messages = [
      dm(1, "maya", "tutor"),
      dm(2, "omar", "own", { cohort_id: null }),
      dm(3, "maya", "ana"),
    ];
    for (const [gone, student] of [
      ["tutor", "maya"],
      ["own", "omar"],
    ]) {
      expect(await listOf(gone)).toEqual([]);
      expect(await chatOf(gone, student)).toEqual([]);
      expect(await chatOf(student, gone)).toHaveLength(1);
    }
    // the student was moved to another tutor first
    t.tables.tutor_assignments[0].ended_at = "2026-12-20";
    expect(await chatOf("own", "omar")).toEqual([]);
    // a classmate's chat stays after the class ends
    for (const m of t.tables.cohort_members) m.left_at = "2026-12-27";
    expect(await chatOf("ana", "maya")).toHaveLength(1);
  });

  it("is no longer shown to their student as their tutor", async () => {
    t.as = "c_omar";
    expect(await (await me()).json()).toMatchObject({ tutor: null });
    t.tables.users.find((u) => u.id === "own")!.role = "tutor";
    expect(await (await me()).json()).toMatchObject({ tutor: { clerkId: "c_own" } });
  });
});

describe("the class chat follows the Cohort purchase", () => {
  const paid = (revoked_at: string | null, over: Record<string, unknown> = {}) => ({
    id: M(1),
    user_id: "c_maya",
    plan_id: "cohort",
    source: "purchase",
    source_ref: "cs_1",
    sponsor_user_id: null,
    starts_at: "2026-12-01T00:00:00Z",
    expires_at: null,
    revoked_at,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  });
  const classes = async () => {
    t.as = "c_maya";
    return ((await (await me()).json()) as { classes: unknown[]; tutor: unknown }).classes.length;
  };

  it("is there with a standing purchase, and gone while it is paused; the tutor stays", async () => {
    t.tables.plan_grants = [paid(null)];
    expect(await classes()).toBe(1);
    expect(await isStudentInCohort("maya", "class", "c_maya")).toBe(true);
    t.tables.plan_grants = [paid("2026-12-20T00:00:00Z")];
    expect(await classes()).toBe(0);
    expect(await isStudentInCohort("maya", "class", "c_maya")).toBe(false);
    expect(await (await members()).json()).toEqual({ peers: [] });
    expect(await (await me()).json()).toMatchObject({ tutor: { clerkId: "c_tutor" } });
    // paid again
    t.tables.plan_grants = [paid(null)];
    expect(await classes()).toBe(1);
  });

  it("is there for a student placed with no purchase", async () => {
    t.tables.plan_grants = [];
    expect(await classes()).toBe(1);
  });

  it("a seat that cannot be read is a failure, not an open chat", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.down = "plan_grants";
    t.as = "c_maya";
    expect((await me()).status).toBe(500);
    expect(await isStudentInCohort("maya", "class", "c_maya")).toBe(false);
  });
});

describe("Chat's first read when a part of it fails", () => {
  it.each([
    ["the class chats", "maya", "chat_channels"],
    ["a Private student's tutor", "omar", "tutor_assignments"],
    ["a tutor's Private students", "own", "tutor_assignments"],
  ])("%s: it says so, and never answers with no chats", async (_, who, table) => {
    t.as = `c_${who}`;
    expect((await me()).status).toBe(200);
    t.made.mockClear();
    t.down = table;
    expect((await me()).status).toBe(500);
    // and no second chat is made for a class that has one
    expect(t.made).not.toHaveBeenCalled();
  });
});

describe("a paused student", () => {
  const paused = (user_id: string) => ({
    user_id,
    integrity_strikes: 2,
    paused_at: "2026-12-20T00:00:00Z",
    paused_reason: "integrity",
  });
  const write = async (who: string, to: string) => {
    t.as = `c_${who}`;
    return sendDm(post({ recipientId: `c_${to}`, content: "hello" }));
  };
  const writeToClass = async (who: string) => {
    t.as = `c_${who}`;
    return sendToClass(post({ channelId: M(7), messageType: "cohort_message", content: "hello" }));
  };
  beforeEach(() => {
    t.tables.chat_standing = [paused("maya"), paused("omar")];
    // the schema asks for a uuid
    t.tables.chat_channels[0].id = M(7);
  });
  const stopped = { paused: true, tutorReviews: true, message: pausedWords(true) };

  it("with no tutor to review it, is promised none, and the admin's list says so", async () => {
    const ways: [string, () => void][] = [
      ["a class with no tutor", () => (t.tables.cohorts[0].tutor_user_id = null)],
      ["a tutor who left", () => (t.tables.users[3].role = "student")],
      ["a class put away", () => (t.tables.cohorts[0].archived_at = "2026-12-21T00:00:00Z")],
    ];
    expect((await pausedForAdmin()).map((s) => s.tutor)).toEqual([true, true]);
    for (const [name, change] of ways) {
      Object.assign(t.tables.cohorts[0], { tutor_user_id: "tutor", archived_at: null });
      t.tables.users[3].role = "tutor";
      change();
      const said = await (await writeToClass("maya")).json();
      expect(said, name).toEqual({
        paused: true,
        tutorReviews: false,
        message: pausedWords(false),
      });
      expect(await (await me()).json(), name).toMatchObject({ paused: true, tutorReviews: false });
      const list = await pausedForAdmin();
      expect(Object.fromEntries(list.map((s) => [s.userUuid, s.tutor])), name).toEqual({
        maya: false,
        omar: true,
      });
    }
    expect(pausedWords(false)).not.toContain("tutor");
  });

  it("a first warning says the tutor was told only where one is", async () => {
    t.outcome = {
      decision: "rejected",
      layer: "integrity",
      reason: "answers",
      rejection_message: "Not that one.",
    };
    expect(await (await write("ana", "maya")).json()).toMatchObject({
      message: "Not that one.",
      warning: warningWords(true),
      tutorReviews: true,
    });
    t.tables.chat_standing = [];
    t.tables.cohorts[0].tutor_user_id = null;
    expect(await (await write("ana", "maya")).json()).toMatchObject({
      warning: warningWords(false),
      tutorReviews: false,
    });
    expect(warningWords(false)).not.toContain("tutor");
  });

  it("cannot write to a classmate, and is told the tutor's chat is open", async () => {
    const res = await write("maya", "ana");
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual(stopped);
    expect(stopped.message).toContain("You can still write to your tutor.");
    expect(t.tables.direct_messages).toEqual([]);
  });

  it("cannot write in the class chat, though the tutor is in it", async () => {
    const res = await writeToClass("maya");
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual(stopped);
    expect(t.tables.chat_messages).toEqual([]);
    // a classmate who is not paused, and the tutor, still can
    expect((await writeToClass("ana")).status).toBe(201);
    expect((await writeToClass("tutor")).status).toBe(201);
  });

  it("writes to their own tutor, in a class or in Private, and the tutor writes back", async () => {
    expect((await write("maya", "tutor")).status).toBe(201);
    expect((await write("tutor", "maya")).status).toBe(201);
    expect((await write("omar", "own")).status).toBe(201);
    expect(t.tables.direct_messages).toHaveLength(3);
    // but not to a tutor who is not theirs
    expect((await write("maya", "own")).status).toBe(403);
  });

  it("in two classes, writes to the tutor of the newest and to no classmate of either", async () => {
    t.tables.cohorts.push({ id: "second", tutor_user_id: "own" });
    for (const user_id of ["maya", "omar"])
      t.tables.cohort_members.push({
        user_id,
        cohort_id: "second",
        left_at: null,
        joined_at: "2026-12-10",
      });
    expect((await write("maya", "own")).status).toBe(201);
    expect((await write("maya", "ana")).status).toBe(403);
    expect((await write("maya", "omar")).status).toBe(403);
  });

  it("is still checked in the tutor's chat, and told why that message was not sent", async () => {
    t.outcome = {
      decision: "rejected",
      layer: "integrity",
      reason: "answers",
      rejection_message: "Not that one.",
    };
    const res = await write("maya", "tutor");
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ rejected: true, message: "Not that one." });
    // the pause begins as before, and says so
    t.tables.chat_standing = [{ ...paused("ana"), integrity_strikes: 1, paused_at: null }];
    expect(await (await write("ana", "maya")).json()).toMatchObject({
      paused: true,
      message: pausedWords(true),
      tutorReviews: true,
    });
    expect(t.tables.chat_standing[0].paused_at).not.toBeNull();
  });

  it("who may no longer write to the other may not react anew, only take back", async () => {
    t.tables.chat_standing = [];
    t.tables.direct_messages = [dm(3, "ana", "maya")];
    const press = (reaction: string | null) => {
      t.as = "c_maya";
      return react(post({ kind: "dm", messageId: M(3), reaction }));
    };
    expect((await press("up")).status).toBe(200);
    for (const m of t.tables.cohort_members) if (m.user_id === "ana") m.left_at = "2026-12-02";
    expect((await press("up")).status).toBe(403);
    expect(t.tables.chat_reactions).toHaveLength(1);
    expect((await press(null)).status).toBe(200);
    expect(t.tables.chat_reactions).toEqual([]);
  });

  it("reacts to nothing a classmate reads, and to their own tutor's messages as before", async () => {
    const inClass = (n: number, from: string) => ({
      id: M(n),
      channel_id: M(7),
      sender_id: from,
      moderation_status: "approved",
    });
    t.tables.chat_messages = [inClass(1, "ana"), inClass(2, "tutor")];
    t.tables.direct_messages = [dm(3, "ana", "maya"), dm(4, "tutor", "maya", { cohort_id: null })];
    const press = async (who: string, kind: string, n: number, reaction: string | null = "up") => {
      t.as = `c_${who}`;
      return react(post({ kind, messageId: M(n), reaction }));
    };
    for (const [kind, n] of [
      ["channel", 1],
      ["channel", 2], // an announcement or a word of the tutor's: the class sees it
      ["dm", 3],
    ] as const) {
      const res = await press("maya", kind, n);
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ paused: true, message: pausedWords(true) });
    }
    expect(t.tables.chat_reactions).toEqual([]);
    expect((await press("maya", "dm", 4)).status).toBe(200);
    // one already there may be taken back, and nobody else is stopped
    expect((await press("maya", "channel", 1, null)).status).toBe(200);
    expect((await press("ana", "channel", 1)).status).toBe(200);
    expect((await press("tutor", "channel", 1)).status).toBe(200);
  });

  it("sends no picture and no question to classmates either", async () => {
    t.as = "c_maya";
    const extras = {
      mediaUrls: ["c_maya/11111111-1111-4111-8111-111111111111.jpg"],
    };
    expect((await sendDm(post({ recipientId: "c_ana", ...extras }))).status).toBe(403);
    expect(
      (await sendToClass(post({ channelId: M(7), messageType: "qa_question", ...extras }))).status
    ).toBe(403);
    expect(t.tables.direct_messages).toEqual([]);
    expect(t.tables.chat_messages).toEqual([]);
    expect((await sendDm(post({ recipientId: "c_tutor", ...extras }))).status).toBe(201);
  });

  it("is seen writing by their own tutor only", async () => {
    const typing = async (who: string, place: unknown) => {
      t.as = `c_${who}`;
      t.tables.chat_presence = [];
      await presence(post({ typing: place }));
      return t.tables.chat_presence[0]?.typing_in ?? null;
    };
    expect(await typing("maya", { channelId: M(7) })).toBeNull();
    expect(await typing("maya", { withClerkId: "c_ana" })).toBeNull();
    expect(await typing("maya", { withClerkId: "c_tutor" })).not.toBeNull();
    expect(await typing("ana", { channelId: M(7) })).not.toBeNull();
  });
});

describe("the check of a message's words", () => {
  const write = {
    dm: (who: string, to: string) => {
      t.as = `c_${who}`;
      return sendDm(post({ recipientId: `c_${to}`, content: "hello" }));
    },
    toClass: (who: string) => {
      t.as = `c_${who}`;
      return sendToClass(
        post({ channelId: M(7), messageType: "cohort_message", content: "hello" })
      );
    },
  };
  beforeEach(() => void (t.tables.chat_channels[0].id = M(7)));

  it("is asked only for a message that may be sent", async () => {
    expect((await write.dm("omar", "ana")).status).toBe(403);
    expect((await write.toClass("omar")).status).toBe(403);
    expect(t.checked).not.toHaveBeenCalled();
    expect((await write.dm("maya", "ana")).status).toBe(201);
    expect((await write.toClass("maya")).status).toBe(201);
    expect(t.checked).toHaveBeenCalledTimes(2);
  });

  it("is not asked when it could not be read who may write", async () => {
    t.down = "cohort_members";
    const answers = await Promise.all([
      write.dm("maya", "ana"),
      write.toClass("maya").catch(() => ({ status: 503 })),
    ]);
    for (const { status } of answers) expect(status).toBeGreaterThanOrEqual(403);
    expect(t.checked).not.toHaveBeenCalled();
  });
});

describe("the same press sent again, its first answer lost", () => {
  const sendKey = M(9);
  const ways = {
    private: () => sendDm(post({ recipientId: "c_maya", content: "hello", sendKey })),
    class: () =>
      sendToClass(
        post({ channelId: M(7), messageType: "cohort_message", content: "hello", sendKey })
      ),
  };
  const table = { private: "direct_messages", class: "chat_messages" };
  beforeEach(() => {
    t.as = "c_ana";
    t.tables.chat_channels[0].id = M(7);
  });

  it.each(["private", "class"] as const)("in the %s chat is one message", async (way) => {
    const first = await (await ways[way]()).json();
    const again = await ways[way]();
    expect(again.status).toBe(201);
    expect((await again.json()).message.id).toBe(first.message.id);
    expect(t.tables[table[way]]).toHaveLength(1);
  });

  it.each(["private", "class"] as const)(
    "in the %s chat is stopped with the same words, and costs one warning, never a pause",
    async (way) => {
      t.outcome = {
        decision: "rejected",
        layer: "integrity",
        reason: "answers",
        rejection_message: INTEGRITY_REJECTION_MESSAGE,
      };
      const first = await (await ways[way]()).json();
      expect(await (await ways[way]()).json()).toEqual(first);
      expect(first.warning).toBeTruthy();
      expect(t.tables.chat_standing).toMatchObject([{ integrity_strikes: 1 }]);
      expect(t.checked).toHaveBeenCalledTimes(1);
    }
  );

  it("is checked again when the check could not be reached the first time", async () => {
    t.outcome = { decision: "rejected", layer: "ai", reason: "down", rejection_message: UNCHECKED };
    expect((await ways.private()).status).toBe(400);
    t.outcome = { decision: "approved" };
    expect((await ways.private()).status).toBe(201);
  });
});
