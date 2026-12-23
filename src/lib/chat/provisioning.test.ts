import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const created: string[] = [];
type Made = { cohort_id: string; channel_type: string };
const inserted: Made[] = [];
/** Channels saved by someone else while this one was being made. */
const others: Made[] = [];
/** Slack channel names already in use, and kinds Slack refuses outright. */
const taken = new Set<string>();
const refused = new Set<string>();

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: (_: string, id: string) => ({
          maybeSingle: async () => ({
            data: { id, name: `Class ${id}`, tier: "small_group" },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/integrations/slack", () => ({
  SlackAdapterError: class extends Error {
    constructor(
      readonly operation: string,
      readonly slackError?: string
    ) {
      super(operation);
    }
  },
  createCohortChannel: vi.fn(async ({ cohortSlug, type }: { cohortSlug: string; type: string }) => {
    const { SlackAdapterError } = await import("@/lib/integrations/slack");
    if (refused.has(type)) throw new SlackAdapterError("create", "ratelimited");
    if (taken.has(`${cohortSlug}:${type}`))
      // the words Slack's own client uses
      throw new SlackAdapterError("create", "An API error occurred: name_taken");
    created.push(`${cohortSlug}:${type}`);
    return { channelId: `S-${cohortSlug}-${type}` };
  }),
}));

vi.mock("@/lib/supabase/queries/chat", () => ({
  findChannelsByCohort: vi.fn(async (id: string) =>
    [...inserted, ...others].filter((r) => r.cohort_id === id)
  ),
  insertChatChannel: vi.fn(async (row: Made) => {
    if (row.cohort_id === "raced") {
      others.push(row);
      throw new Error("duplicate key value violates unique constraint");
    }
    inserted.push(row);
    return { id: `${row.cohort_id}-${row.channel_type}`, ...row };
  }),
}));

const { ensureClassChats, ensureCohortChannels } = await import("./provisioning");

describe("ensureClassChats", () => {
  beforeEach(() => {
    created.length = 0;
    inserted.length = 0;
    others.length = 0;
    taken.clear();
    refused.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("SLACK_BOT_TOKEN", "test-token");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("makes the chat and Q&A channels for a class that has none", async () => {
    expect(await ensureClassChats(["c1", "c2"], ["c1"])).toBe(true);
    expect(created).toEqual(["class-c2:cohort_chat", "class-c2:qa"]);
    expect(inserted.map((r) => `${r.cohort_id}:${r.channel_type}`)).toEqual([
      "c2:cohort_chat",
      "c2:qa",
    ]);
  });

  it("does nothing when every class has its chat", async () => {
    expect(await ensureClassChats(["c1"], ["c1"])).toBe(false);
    expect(created).toEqual([]);
  });

  it("does nothing without a Slack token (local development)", async () => {
    vi.stubEnv("SLACK_BOT_TOKEN", "");
    expect(await ensureClassChats(["c1"], [])).toBe(false);
    expect(created).toEqual([]);
  });

  it("opens for a class whose name an earlier class had", async () => {
    taken.add("class-spring-26:cohort_chat");
    expect(await ensureClassChats(["spring 26"], [])).toBe(true);
    expect(created[0]).toBe("class-spring-26-spring 2:cohort_chat");
    expect(inserted).toHaveLength(2);
  });

  it("uses the other one's channel when two people open Chat at once", async () => {
    expect(await ensureCohortChannels("raced")).toMatchObject({ createdNow: 0 });
  });

  it("still opens the class chat when the Q&A channel could not be made", async () => {
    refused.add("qa");
    expect(await ensureClassChats(["c1"], [])).toBe(true);
    expect(inserted.map((r) => r.channel_type)).toEqual(["cohort_chat"]);
  });
});
