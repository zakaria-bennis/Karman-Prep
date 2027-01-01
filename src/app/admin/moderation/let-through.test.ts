// A held class message is sent to its class once, however many times it is let through. Made-up ids.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  post: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: "admin" }),
}));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: vi.fn() }));
vi.mock("@/lib/chat/pictures", () => ({ mustOpen: async () => [], SLACK_LINK_SECONDS: 60 }));
vi.mock("@/lib/integrations/slack", () => ({ postMessage: t.post }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
import { keepOut, letThrough } from "./actions";

const MESSAGE = "00000000-0000-4000-8000-000000000001";
const press = () => letThrough({ kind: "chat", id: MESSAGE });
const saved = () => t.tables.chat_messages[0];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.post.mockReset().mockResolvedValue({ ts: "17.1" });
  t.tables = {
    chat_messages: [
      {
        id: MESSAGE,
        channel_id: "ch1",
        sender_id: "s1",
        content: "Hello",
        media_urls: [],
        moderation_status: "flagged",
        slack_message_ts: "flagged-1",
      },
    ],
    chat_channels: [{ id: "ch1", slack_channel_id: "C1" }],
    moderation_actions: [],
  };
});

it("two presses at once send it once", async () => {
  const both = await Promise.all([press(), press()]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(t.post).toHaveBeenCalledTimes(1);
  expect(saved()).toMatchObject({ moderation_status: "approved", slack_message_ts: "17.1" });
});

it("is held again when the class chat did not take it", async () => {
  t.post.mockRejectedValueOnce(new Error("down"));
  expect((await press()).ok).toBe(false);
  expect(saved()).toMatchObject({ moderation_status: "flagged", human_reviewed: false });
  expect((await press()).ok).toBe(true);
});

it("of two admins on one private message, only the first decides", async () => {
  t.tables.direct_messages = [{ id: MESSAGE, sender_id: "s1", moderation_status: "flagged" }];
  const which = { kind: "dm", id: MESSAGE };
  const both = await Promise.all([letThrough(which), keepOut(which)]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(t.tables.moderation_actions).toHaveLength(1);
});
