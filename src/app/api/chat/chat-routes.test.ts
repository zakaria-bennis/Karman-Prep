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
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: () => {},
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.as }) }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/chat/provisioning", () => ({ ensureClassChats: t.made }));
vi.mock("@/lib/chat-assistant/answer", () => ({
  answerInTutorChat: async () => {},
  assistantAnswersNow: () => false,
}));
vi.mock("@/lib/moderation/pipeline", () => ({
  moderateMessage: async (m: { mediaUrls: string[]; staff: Promise<boolean> }) => {
    await m.staff;
    t.checked(m.mediaUrls);
    return { decision: "approved" };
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
