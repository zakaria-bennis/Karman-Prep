// The messages the AI check gave no answer for, tried again: the check down, both down, and back again. The real
// pipeline runs here; only the two checks, the emails and Slack are stand-ins.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  openai: vi.fn(),
  karman: vi.fn(),
  danger: vi.fn(async () => {}),
  daily: vi.fn(async () => {}),
  slackMissing: vi.fn(async () => {}),
  post: vi.fn(async () => ({ ts: "1700000000.1", channelId: "C" })),
  remove: vi.fn(async () => {}),
  cost: vi.fn(async () => null),
  paused: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("./providers", () => ({ callOpenAIModeration: t.openai }));
vi.mock("./karman-classifier", () => ({ callKarmanClassifier: t.karman }));
vi.mock("@/lib/chat-assistant/alert", () => ({
  CHECK_DOWN: ["check-down", "down", []],
  alertChatDanger: t.danger,
  alertSlackMissing: t.slackMissing,
  tellOnceADay: t.daily,
}));
vi.mock("@/lib/integrations/slack", () => ({ postMessage: t.post, deleteMessage: t.remove }));
vi.mock("@/lib/chat/pictures", () => ({
  SLACK_LINK_SECONDS: 1,
  mustOpen: async (kept: string[]) => kept.map((k) => `https://signed/${k}`),
}));
vi.mock("@/lib/chat/standing", async (real) => ({
  ...(await real<typeof import("@/lib/chat/standing")>()),
  getStanding: async () => ({ strikes: 0, paused: t.paused }),
  applyConsequence: t.cost,
}));
vi.mock("@/lib/chat/extras", async (real) => ({
  ...(await real<typeof import("@/lib/chat/extras")>()),
  pairOf: async () => ({ ok: true, cohortId: "class", tutorUuid: null }),
}));
vi.mock("@/lib/supabase/queries/chat", async (real) => ({
  ...(await real<typeof import("@/lib/supabase/queries/chat")>()),
  findSharedCohort: async () => "class",
  findChatChannelById: async () => ({ id: "room", cohort_id: "class", slack_channel_id: "C" }),
  isStudentInCohort: async () => true,
  isTutorOfChannel: async () => false,
  isStudentMuted: async () => false,
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
import { NOT_YET_CHECKED, TAKEN_DOWN, WAITING } from "./later";
import { recheckMessages } from "./recheck";

const clean = { flagged: false, isHighSeverity: false, worstCategory: null, worstScore: 0 };
const fine = { flagged: false, reason: "fine" };
const row = (id: string, over: Record<string, unknown>) => ({
  id,
  sender_id: "maya",
  content: "how do you set up number 14?",
  media_urls: [],
  question: null,
  rejection_message: null,
  keyword_flagged: false,
  created_at: "2027-01-01T10:00:00Z",
  ...over,
});
const waits = { moderation_status: "flagged", ai_flagged: true, ai_flag_reason: WAITING };
const went = { moderation_status: "approved", ai_flagged: false, ai_flag_reason: NOT_YET_CHECKED };
const inClass = {
  channel_id: "room",
  message_type: "cohort_message",
  slack_message_ts: "pending-1",
};
const dm = () => t.tables.direct_messages[0];
const room = () => t.tables.chat_messages[0];

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  t.paused = false;
  t.openai.mockResolvedValue(clean);
  t.karman.mockResolvedValue(fine);
  t.tables = {
    users: [{ id: "maya", clerk_id: "c_maya", role: "student" }],
    chat_messages: [],
    direct_messages: [],
  };
});

describe("while the AI check is down", () => {
  beforeEach(() => {
    t.karman.mockRejectedValue(new Error("down"));
  });

  it("a photo keeps waiting, a delivered message stays, and the team is told", async () => {
    t.tables.direct_messages = [
      row("photo", { recipient_id: "ana", media_urls: ["a.jpg"], ...waits }),
      row("words", { recipient_id: "ana", ...went }),
    ];
    const before = structuredClone(t.tables.direct_messages);
    await recheckMessages();
    expect(t.tables.direct_messages).toEqual(before);
    expect(t.daily).toHaveBeenCalledWith("check-down", "down", []);
  });

  it("words that waited go out once the second check is back, still to be checked", async () => {
    t.tables.direct_messages = [row("words", { recipient_id: "ana", ...waits })];
    await recheckMessages();
    expect(dm()).toMatchObject(went);
  });
});

it("while both are down, nothing moves", async () => {
  t.karman.mockRejectedValue(new Error("down"));
  t.openai.mockRejectedValue(new Error("down"));
  t.tables.direct_messages = [
    row("a", { recipient_id: "ana", ...waits }),
    row("b", { recipient_id: "ana", ...went }),
  ];
  const before = structuredClone(t.tables.direct_messages);
  await recheckMessages();
  expect(t.tables.direct_messages).toEqual(before);
});

describe("when the check is back", () => {
  it("a photo that waited goes out by itself, to its class and to Slack, once", async () => {
    t.tables.chat_messages = [row("photo", { ...inClass, media_urls: ["a.jpg"], ...waits })];
    await recheckMessages();
    expect(room()).toMatchObject({
      moderation_status: "approved",
      ai_flag_reason: null,
      slack_message_ts: "1700000000.1",
    });
    await recheckMessages();
    expect(t.post).toHaveBeenCalledTimes(1);
  });

  it("a photo found bad never goes out, and counts as it would have", async () => {
    t.karman.mockResolvedValue({ flagged: true, category: "sexual", reason: "nudity" });
    t.tables.chat_messages = [row("photo", { ...inClass, media_urls: ["a.jpg"], ...waits })];
    await recheckMessages();
    expect(room()).toMatchObject({
      moderation_status: "rejected",
      ai_flag_reason: "Karman: sexual: nudity",
    });
    expect(t.post).not.toHaveBeenCalled();
    expect(t.cost).toHaveBeenCalledWith("maya", { kind: "pause", reason: "content" });
  });

  it("a delivered message found clean is done with", async () => {
    t.tables.direct_messages = [row("words", { recipient_id: "ana", ...went })];
    await recheckMessages();
    expect(dm()).toMatchObject({ moderation_status: "approved", ai_flag_reason: null });
  });

  it("a delivered message found bad is taken down, in Slack too, and counts", async () => {
    t.karman.mockResolvedValue({ flagged: true, category: "cheating", reason: "a bare answer" });
    t.tables.chat_messages = [
      row("words", { ...inClass, slack_message_ts: "1699999999.5", ...went }),
    ];
    await recheckMessages();
    expect(room()).toMatchObject({
      moderation_status: "rejected",
      ai_flagged: true,
      ai_flag_reason: "Karman: a bare answer",
      rejection_message: TAKEN_DOWN,
    });
    expect(t.remove).toHaveBeenCalledWith("C", "1699999999.5");
    expect(t.cost).toHaveBeenCalledWith("maya", { kind: "strike" });
  });

  it("a delivered message a person must judge is taken back until they have", async () => {
    t.openai.mockResolvedValue({
      ...clean,
      flagged: true,
      worstCategory: "violence",
      worstScore: 0.3,
    });
    t.tables.direct_messages = [row("words", { recipient_id: "ana", ...went })];
    await recheckMessages();
    expect(dm()).toMatchObject({
      moderation_status: "flagged",
      ai_flag_reason: "OpenAI: violence (0.30)",
    });
  });

  it("tells the team of danger only the check heard", async () => {
    t.openai.mockResolvedValue({
      flagged: true,
      isHighSeverity: true,
      worstCategory: "self-harm/intent",
      worstScore: 0.9,
    });
    t.tables.direct_messages = [row("words", { recipient_id: "ana", ...waits })];
    await recheckMessages();
    expect(t.danger).toHaveBeenCalledWith("c_maya", "stopped");
    expect(dm().rejection_message).toContain("988");
  });

  it("one whose sender was paused meanwhile stays held, and is not checked", async () => {
    t.paused = true;
    t.tables.direct_messages = [row("words", { recipient_id: "ana", ...waits })];
    await recheckMessages();
    expect(dm()).toMatchObject(waits);
    expect(t.karman).not.toHaveBeenCalled();
  });

  it("never undoes what an admin decided while it was being checked", async () => {
    t.tables.direct_messages = [row("photo", { recipient_id: "ana", ...waits })];
    t.karman.mockImplementation(async () => {
      dm().moderation_status = "rejected";
      return fine;
    });
    await recheckMessages();
    expect(dm().moderation_status).toBe("rejected");
  });

  it("leaves a message held for a person alone", async () => {
    t.tables.direct_messages = [
      row("held", { recipient_id: "ana", ...waits, ai_flag_reason: "OpenAI: violence (0.30)" }),
    ];
    await recheckMessages();
    expect(t.karman).not.toHaveBeenCalled();
  });
});

it("the index holds the very words the messages are marked with", () => {
  const sql = readFileSync("supabase/migrations/20270102010000_messages_to_recheck.sql", "utf8");
  expect(sql.split(`ai_flag_reason = '${NOT_YET_CHECKED}'`)).toHaveLength(3);
});
