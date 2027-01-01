// What a chat reader is shown was checked first, and says truly who wrote it. Made-up people.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  as: "",
  firstName: "",
  checked: [] as string[],
  uploads: 0,
  mails: 0,
  after: [] as Promise<unknown>[],
  outcome: { decision: "approved" } as Record<string, unknown>,
  slackDown: false,
  posts: 0,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: (f: () => Promise<unknown>) => void t.after.push(f()),
}));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ firstName: t.firstName, lastName: "Lee" }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.as }) }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/integrations/slack", () => ({
  postMessage: async () => {
    t.posts++;
    if (t.slackDown) throw new Error("no Slack");
    return { ts: String(Math.random()) };
  },
  SlackAdapterError: class extends Error {},
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "x@example.com",
  resend: { emails: { send: async () => (t.mails++, { data: { id: "1" }, error: null }) } },
}));
vi.mock("@/lib/chat-assistant/answer", () => ({
  answerInTutorChat: async () => {},
  assistantAnswersNow: () => false,
}));
vi.mock("@/lib/moderation/pipeline", () => ({
  moderateMessage: async (m: { content: string }) => (t.checked.push(m.content), t.outcome),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const storage = {
    from: () => ({
      upload: async () => (t.uploads++, { error: null }),
      createSignedUrl: async (p: string) => ({
        data: { signedUrl: `https://s/${p}` },
        error: null,
      }),
      createSignedUrls: async (ps: string[]) => ({
        data: ps.map((path) => ({ path, signedUrl: `https://s/${path}`, error: null })),
        error: null,
      }),
    }),
  };
  return { createAdminClient: () => Object.assign(memorySupabase(t.tables).client, { storage }) };
});
vi.mock("@/lib/supabase/queries/chat", async (real) => ({
  ...(await real<typeof import("@/lib/supabase/queries/chat")>()),
  // the in-memory database has no such join, and no "or" of two pairs
  isTutorOfChannel: async (id: string) => id === "tutor",
  listDirectMessages: async () => t.tables.direct_messages,
}));
import { GET as readDms, POST as sendDm } from "@/app/api/chat/dm/route";
import { POST as send } from "@/app/api/chat/send/route";
import { GET as readClass } from "@/app/api/chat/messages/route";
import { POST as upload } from "@/app/api/chat/upload/route";

const ROOM = "00000000-0000-4000-8000-0000000000aa";
const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  first_name: id,
  last_name: "Lee",
  email: `${id}@example.com`,
});
beforeEach(() => {
  vi.stubEnv("SLACK_BOT_TOKEN", "made-up");
  vi.stubEnv("MODERATION_ALERT_EMAIL", "a@example.com");
  Object.assign(t, {
    checked: [],
    uploads: 0,
    mails: 0,
    after: [],
    outcome: { decision: "approved" },
    slackDown: false,
    posts: 0,
  });
  t.as = "c_maya";
  t.firstName = "maya";
  t.tables = {
    users: [
      person("maya", "student"),
      person("ana", "student"),
      person("tutor", "tutor"),
      person("boss", "admin"),
    ],
    cohorts: [{ id: "class", tutor_user_id: "tutor" }],
    cohort_members: ["maya", "ana"].map((user_id) => ({
      user_id,
      cohort_id: "class",
      left_at: null,
      joined_at: "2026-12-01",
    })),
    chat_channels: [
      {
        id: ROOM,
        cohort_id: "class",
        channel_type: "cohort_chat",
        display_name: "C",
        slack_channel_id: "S",
        cohorts: { tutor_user_id: "tutor" },
      },
    ],
    tutor_assignments: [],
    direct_messages: [],
    chat_messages: [],
    chat_reactions: [],
    chat_standing: [],
    channel_mutes: [],
    parent_student_links: [],
    question_ask_log: [],
  };
});
const post = (b: unknown) =>
  new NextRequest("https://k.test/x", { method: "POST", body: JSON.stringify(b) });
const question = {
  skill: "MADE-UP-SKILL",
  from: "MADE-UP-FROM",
  section: "Math",
  prompt: "2+2?",
  choices: ["4"],
  flagged: false,
};

it("every word of a shared question that is delivered was checked", async () => {
  expect((await sendDm(post({ recipientId: "c_ana", question }))).status).toBe(201);
  t.as = "c_ana";
  const res = await readDms(new NextRequest("https://k.test/x?withUserId=c_maya"));
  const seen = JSON.stringify(await res.json());
  expect(seen).toContain("MADE-UP-SKILL"); // delivered to the classmate
  expect(t.checked.join()).toContain("MADE-UP-SKILL");
});

it("the tutor is known by their account, not by the name they go by", async () => {
  const say = (as: string) => (
    (t.as = as),
    (t.firstName = "tutor"),
    send(post({ channelId: ROOM, messageType: "cohort_message", content: `from ${as}` }))
  );
  expect((await say("c_tutor")).status).toBe(201);
  expect((await say("c_maya")).status).toBe(201);
  // someone else on Karman's team, in the same class chat
  expect((await say("c_boss")).status).toBe(201);
  t.as = "c_ana";
  const res = await readClass(new NextRequest(`https://k.test/x?channelId=${ROOM}`));
  const { messages } = (await res.json()) as { messages: Record<string, unknown>[] };
  expect(messages).toHaveLength(3);
  const tutors = Object.fromEntries(messages.map((m) => [m.content, m.from_tutor]));
  expect(tutors).toEqual({ "from c_tutor": true, "from c_maya": false, "from c_boss": false });
  // the class moves to another tutor: the earlier one's messages stay under their own name
  t.tables.cohorts[0].tutor_user_id = "boss";
  const after = await readClass(new NextRequest(`https://k.test/x?channelId=${ROOM}`));
  const now = ((await after.json()) as { messages: Record<string, unknown>[] }).messages;
  expect(now.filter((m) => m.from_tutor).map((m) => m.content)).toEqual(["from c_boss"]);
});

it("a parent does not read the class chat, not even what their own child wrote", async () => {
  const mine = { channelId: ROOM, messageType: "cohort_message", content: "mine" };
  expect((await send(post(mine))).status).toBe(201);
  t.tables.users.push({ ...t.tables.users[0], id: "mom", clerk_id: "c_mom", role: "parent" });
  t.tables.parent_student_links = [{ parent_user_id: "mom", student_user_id: "maya" }];
  t.as = "c_mom";
  const res = await readClass(new NextRequest(`https://k.test/x?channelId=${ROOM}`));
  expect(res.status).toBe(403);
  expect(await res.text()).not.toContain("mine");
});

it("a class message carries its sender's name", async () => {
  const res = await send(
    post({ channelId: ROOM, messageType: "cohort_message", content: "hi", isAnonymous: true })
  );
  expect(res.status).toBe(201);
  expect(t.tables.chat_messages[0].display_name_override).toBe("maya L.");
});

it.each([
  [
    "the class chat",
    () => send(post({ channelId: ROOM, messageType: "cohort_message", content: "x" })),
  ],
  ["a private chat", () => sendDm(post({ recipientId: "c_ana", content: "x" }))],
])("in %s the sender is not told what the check noted", async (_, go) => {
  t.outcome = { decision: "approved_with_flag", reason: "a note for reviewers" };
  const res = await go();
  t.outcome = { decision: "approved" };
  expect(res.status).toBe(201);
  const body = (await res.json()) as { message: Record<string, unknown> };
  expect(body.message.content).toBe("x");
  expect(JSON.stringify(body)).not.toContain("a note for reviewers");
});

const file = (bytes: number[]) => {
  const form = new FormData();
  form.append("file", new File([new Uint8Array(bytes)], "a.png", { type: "image/png" }));
  return { headers: new Headers(), formData: async () => form } as unknown as NextRequest;
};
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
it("a class message Slack did not take is kept, and the team is told once a day", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.slackDown = true;
  const say = (content: string) =>
    send(post({ channelId: ROOM, messageType: "cohort_message", content }));
  expect((await say("Hello all")).status).toBe(201);
  await Promise.all(t.after);
  expect([t.posts, t.mails]).toEqual([2, 1]);
  expect(t.tables.chat_messages).toMatchObject([
    { content: "Hello all", moderation_status: "approved" },
  ]);
  expect((await say("Anyone here?")).status).toBe(201);
  await Promise.all(t.after);
  expect(t.mails).toBe(1);
});

it("a moving picture is refused, and nothing is stored", async () => {
  const actl = [0, 0, 0, 8, 0x61, 0x63, 0x54, 0x4c, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0];
  expect((await upload(file([...PNG, ...actl]))).status).toBe(400);
  expect(t.uploads).toBe(0);
});
