// Who has each part of the AI: off until he says, his own account first, and never without its key.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
const m = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  down: false,
  role: vi.fn<() => Promise<string | null>>(async () => "student"),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: m.role }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => db }));
const db = {
  from: () => ({
    select: () => ({
      in: async () => (m.down ? { data: null, error: new Error("down") } : { data: m.rows }),
    }),
    upsert: async (row: Record<string, unknown>) => {
      m.rows = [...m.rows.filter((r) => r.key !== row.key), row];
      return { error: null };
    },
  }),
} as unknown as SupabaseClient;

import { AI_PARTS, hasKey } from "./parts";
import { aiOn, partsFor, readSwitches, sessionsRead, setSwitch } from "./switches";

const has = async () => [...(await partsFor("s1"))];
beforeEach(() => {
  m.rows = [];
  m.down = false;
  m.role.mockClear().mockResolvedValue("student");
  vi.stubEnv("DEEPSEEK_API_KEY", "k");
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe("the AI switches", () => {
  it("are all off with no row, and when they cannot be read", async () => {
    expect(await has()).toEqual([]);
    for (const p of AI_PARTS) await setSwitch(p, "everyone", "admin");
    expect(await has()).toEqual([...AI_PARTS]);
    m.down = true;
    expect(await has()).toEqual([]);
    expect(await sessionsRead()).toBe(false);
    // the page must say so, and not show "off"
    expect(await readSwitches()).toBeNull();
  });

  it("on for him alone, a student does not have it", async () => {
    await setSwitch("tutor", "staff", "admin");
    expect(await aiOn("tutor", "s1")).toBe(false);
    m.role.mockResolvedValue("admin");
    expect(await aiOn("tutor", "a1")).toBe(true);
    m.role.mockRejectedValue(new Error("down"));
    expect(await aiOn("tutor", "a1")).toBe(false);
  });

  it("asks who somebody is only while a part is on for him alone", async () => {
    await setSwitch("work", "everyone", "admin");
    await has();
    expect(m.role).not.toHaveBeenCalled();
  });

  it("talking goes with the tutor", async () => {
    await setSwitch("voice", "everyone", "admin");
    expect(await has()).toEqual([]);
    await setSwitch("tutor", "everyone", "admin");
    expect(await has()).toEqual(["tutor", "voice"]);
  });

  it("offers nothing without a key, a photo of paper no more than the tutor", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    for (const p of AI_PARTS) await setSwitch(p, "everyone", "admin");
    expect(await has()).toEqual([]);
    expect(AI_PARTS.filter((p) => hasKey({}, p))).toEqual([]);
    // each needs the key of its own company; talking is a way to reach the tutor
    expect(AI_PARTS.filter((p) => hasKey({ DEEPSEEK_API_KEY: "k" }, p))).toEqual([
      "work",
      "session",
    ]);
    expect(AI_PARTS.filter((p) => hasKey({ ANTHROPIC_API_KEY: "k" }, p))).toEqual([
      "tutor",
      "voice",
      "remix",
    ]);
  });
});
