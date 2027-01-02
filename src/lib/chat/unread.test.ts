// What a class chat counts as new since it was last read. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { classUnread } from "./extras";

const NOW = Date.parse("2027-01-10T20:00:00.000Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const said = (hoursAgo: number, over = {}) => ({
  channel_id: "class",
  sender_id: "leo",
  message_type: "cohort_message",
  moderation_status: "approved",
  created_at: ago(hoursAgo),
  human_reviewed_at: null,
  ...over,
});
const unread = async (messages: object[], readHoursAgo: number | null) => {
  h.client = memorySupabase({
    chat_messages: messages as Record<string, unknown>[],
    chat_channel_reads:
      readHoursAgo === null
        ? []
        : ["chat", "announcements"].map((scope) => ({
            user_id: "maya",
            channel_id: "class",
            scope,
            read_at: ago(readHoursAgo),
          })),
  }).client;
  return (await classUnread("maya", ["class"])).class;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  return () => vi.useRealTimers();
});

describe("what is new in a class chat", () => {
  it("is what was written since it was read, by someone else", async () => {
    const got = await unread([said(1), said(3), said(1, { sender_id: "maya" })], 2);
    expect(got).toEqual({ chat: 1, announcements: 0 });
  });

  it("is also a message held for review and let through after it was read", async () => {
    const held = { human_reviewed_at: ago(1) };
    expect(await unread([said(30, held), said(30, { ...held, sender_id: "maya" })], 2)).toEqual({
      chat: 1,
      announcements: 0,
    });
    expect(await unread([said(30, { ...held, message_type: "announcement" })], 2)).toEqual({
      chat: 0,
      announcements: 1,
    });
  });

  it("is not one let through before it was read, nor one still held", async () => {
    const before = said(30, { human_reviewed_at: ago(3) });
    const waits = said(1, { moderation_status: "flagged" });
    expect(await unread([before, waits], 2)).toEqual({ chat: 0, announcements: 0 });
  });

  it("goes a week back in a chat never read", async () => {
    expect(await unread([said(24), said(24 * 8)], null)).toEqual({ chat: 1, announcements: 0 });
  });
});
