// What one account may use of the chat in a day: photos, and the after-hours assistant. Made-up people.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  as: "",
  uploads: 0,
  uploadFails: false,
  used: new Map<string, number>(),
  after: [] as Promise<unknown>[],
  kept: [] as Record<string, unknown>[],
  ask: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: (f: () => Promise<unknown>) => void t.after.push(f()),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.as }) }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/integrations/resend/client", () => ({ FROM: "x@example.com", resend: {} }));
vi.mock("@/lib/question-ask/limit", () => ({
  takeAsk: async (key: string, most: number) => {
    const n = (t.used.get(key) ?? 0) + 1;
    if (n > most) return { ok: false, why: "limit" };
    t.used.set(key, n);
    return { ok: true, left: most - n, giveBack: async () => void t.used.set(key, n - 1) };
  },
}));
vi.mock("@/lib/student-memory/known", () => ({ knownOf: async () => null }));
vi.mock("@/lib/chat-assistant/model", async (real) => ({
  ...(await real<typeof import("@/lib/chat-assistant/model")>()),
  chatAssistantEnabled: () => true,
  isAfterHours: () => true,
}));
vi.mock("@/lib/ai/ledger", () => ({ noteClaude: async () => {} }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { parse: t.ask };
  },
}));
vi.mock("@/lib/moderation/pipeline", () => ({
  moderateMessage: async () => ({ decision: "approved" }),
}));
vi.mock("@/lib/supabase/queries/chat", async (real) => ({
  ...(await real<typeof import("@/lib/supabase/queries/chat")>()),
  listDirectMessages: async () => [],
  // as the database's own index does: the same press is one row
  insertDirectMessage: async (row: Record<string, unknown>) => {
    if (row.client_msg_id && t.kept.some((k) => k.client_msg_id === row.client_msg_id))
      throw Object.assign(new Error("duplicate"), { code: "23505" });
    const kept = { id: `m${t.kept.length}`, ...row };
    t.kept.push(kept);
    return kept;
  },
  findDirectMessageByClientMsgId: async (k: { clientMsgId: string }) =>
    t.kept.find((r) => r.client_msg_id === k.clientMsgId) ?? null,
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const storage = {
    from: () => ({
      upload: async () => (t.uploads++, { error: t.uploadFails ? { message: "no" } : null }),
      createSignedUrl: async () => ({ data: { signedUrl: "https://s/a" }, error: null }),
    }),
  };
  return { createAdminClient: () => Object.assign(memorySupabase(t.tables).client, { storage }) };
});

import { ANSWERS_A_DAY } from "@/lib/chat-assistant/answer";
import { FALLBACK_REPLY } from "@/lib/chat-assistant/model";
import { POST as sendDm } from "./dm/route";
import { POST as upload } from "./upload/route";

const person = (id: string, role: string) => ({ id, clerk_id: `c_${id}`, role, first_name: id });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T05:00:10Z") });
  t.as = "c_omar";
  t.uploads = 0;
  t.uploadFails = false;
  t.used.clear();
  t.after = [];
  t.kept = [];
  t.ask.mockReset().mockResolvedValue({
    stop_reason: "end_turn",
    parsed_output: { reply: "Try the discriminant.", needs_tutor: false, urgent: false },
  });
  t.tables = {
    users: [person("omar", "student"), person("own", "tutor"), person("lone", "student")],
    cohorts: [],
    cohort_members: [],
    tutor_assignments: [{ tutor_user_id: "own", student_user_id: "omar", ended_at: null }],
    chat_standing: [],
    direct_messages: [],
  };
});

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const END = [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
const read = vi.fn();
const photo = (length = 100) =>
  upload({
    headers: new Headers({ "content-length": String(length) }),
    formData: async () => {
      read();
      const form = new FormData();
      const bytes = new Uint8Array([...PNG, ...END]);
      form.append("file", new File([bytes], "a.png", { type: "image/png" }));
      return form;
    },
  } as unknown as NextRequest);

it("a student sends 60 photos in a day, a tutor more", async () => {
  for (let i = 0; i < 60; i++) expect((await photo()).status).toBe(200);
  expect((await photo()).status).toBe(429);
  expect(t.uploads).toBe(60);
  t.as = "c_own";
  for (let i = 0; i < 61; i++) expect((await photo()).status).toBe(200);
});

it("a photo that was not kept is not counted", async () => {
  t.uploadFails = true;
  expect((await photo()).status).toBe(500);
  expect(t.used.get("photo:c_omar")).toBe(0);
});

it("a photo needs a chat to go to, and one too big is refused unread", async () => {
  read.mockClear();
  expect((await photo(50_000_000)).status).toBe(413);
  t.as = "c_lone";
  expect((await photo()).status).toBe(403);
  expect(read).not.toHaveBeenCalled();
  expect(t.uploads).toBe(0);
});

const say = async (content: string) => {
  const res = await sendDm(
    new NextRequest("https://k.test/api", {
      method: "POST",
      body: JSON.stringify({ recipientId: "c_own", content }),
    })
  );
  await Promise.all(t.after);
  return res.status;
};
const replies = () => t.kept.filter((r) => r.from_assistant).map((r) => r.content);

it("a double press is one message and one answer", async () => {
  expect(await say("why is it B?")).toBe(201);
  expect(await say("why is it B?")).toBe(201);
  expect(t.ask).toHaveBeenCalledOnce();
  expect(replies()).toEqual(["Try the discriminant."]);
});

it("past the day's answers the tutor will answer, and danger is still met with help", async () => {
  t.used.set("after-hours:c_omar", ANSWERS_A_DAY - 1);
  await say("one more?");
  await say("and another?");
  await say("i'm not safe at home");
  expect(t.ask).toHaveBeenCalledOnce();
  expect(replies().slice(0, 2)).toEqual(["Try the discriminant.", FALLBACK_REPLY]);
  expect(replies()[2]).toContain("988");
});
