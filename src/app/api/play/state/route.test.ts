import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  userId: "user_a" as string | null,
  role: "student" as string | null,
  read: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.userId }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => m.role }));
vi.mock("@/lib/play/server/page-reads", () => ({ readForPage: m.read }));

const { GET } = await import("./route");
const get = (query: string) => GET(new Request(`https://karmanprep.com/api/play/state?${query}`));
const scope = encodeURIComponent(JSON.stringify({ kind: "section", section: "Math" }));

beforeEach(() => {
  vi.clearAllMocks();
  m.userId = "user_a";
  m.role = "student";
  m.read.mockResolvedValue({ run: 4, when: null });
});

describe("GET /api/play/state", () => {
  it("reads for the signed-in student, with the scope checked, and is never cached", async () => {
    const res = await get(`what=endless-best&scope=${scope}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ ok: true, value: { run: 4, when: null } });
    expect(m.read).toHaveBeenCalledWith("user_a", {
      what: "endless-best",
      scope: { kind: "section", section: "Math" },
    });
  });

  it("lets an admin read, as the actions did", async () => {
    m.role = "admin";
    expect((await get("what=second-chances")).status).toBe(200);
  });

  it("refuses a visitor who is not signed in, or not a student, before reading anything", async () => {
    m.userId = null;
    expect((await get("what=saver-offer")).status).toBe(401);
    m.userId = "user_b";
    m.role = "tutor";
    const res = await get("what=saver-offer");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      ok: false,
      error: "Sign in with a student account to practice.",
    });
    expect(m.read).not.toHaveBeenCalled();
  });

  it("refuses an unknown read, a missing or malformed scope, and extra fields", async () => {
    for (const query of [
      "what=coins",
      "what=endless-best",
      "what=trial-standing&scope=%7Bnot-json",
      `what=trial-standing&scope=${encodeURIComponent('{"kind":"skill","skillId":"nope"}')}`,
      "what=saver-offer&extra=1",
    ])
      expect((await get(query)).status, query).toBe(400);
    expect(m.read).not.toHaveBeenCalled();
  });

  it("says nothing about the database when a read fails", async () => {
    m.read.mockRejectedValue(new Error("relation portal_rewards does not exist"));
    const res = await get("what=second-chances");
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("portal_rewards");
  });
});
