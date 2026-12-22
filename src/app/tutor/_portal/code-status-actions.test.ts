// Keeping an outside tutor's status: only for a student on their own code, only while their plan is
// active, never twice for the same words, and never while an admin is only looking.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  writer: vi.fn(),
  rights: vi.fn(),
  last: null as { body: string } | null,
  insert: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: m.writer,
  userIdOf: vi.fn(async () => "u-leo"),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: m.rights }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: m.last }),
        insert: m.insert,
      };
      return q;
    },
  }),
}));

import { actionKeepCodeStatus } from "./code-status-actions";

const send = (text = "Leo worked on circles.") =>
  actionKeepCodeStatus({ studentClerkId: "c-leo", text });

beforeEach(() => {
  vi.clearAllMocks();
  m.last = null;
  m.writer.mockResolvedValue({ kind: "affiliate", clerkId: "c-priya", userId: "u-priya" });
  m.rights.mockResolvedValue({ allowed: true, capabilities: new Set(["assign"]) });
  m.insert.mockResolvedValue({ error: null });
});

describe("keeping a status", () => {
  it("keeps the words, as this tutor's", async () => {
    expect(await send()).toEqual({ ok: true, value: undefined });
    expect(m.insert).toHaveBeenCalledWith({
      student_user_id: "u-leo",
      tutor_user_id: "u-priya",
      body: "Leo worked on circles.",
    });
  });

  it("keeps one when it was copied and then opened in email", async () => {
    m.last = { body: "Leo worked on circles." };
    expect((await send()).ok).toBe(true);
    expect(m.insert).not.toHaveBeenCalled();
  });

  it.each([
    ["a student on nobody's code, or another's", { allowed: false, capabilities: new Set() }],
    ["a lapsed plan", { allowed: true, capabilities: new Set(["remove"]) }],
  ])("refuses %s", async (_name, rights) => {
    m.rights.mockResolvedValue(rights);
    expect((await send()).ok).toBe(false);
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("refuses a Karman tutor, an admin only looking, and empty words", async () => {
    m.writer.mockResolvedValueOnce({ kind: "staff", clerkId: "c", userId: "u" });
    expect((await send()).ok).toBe(false);
    m.writer.mockResolvedValueOnce("You are viewing as this tutor.");
    expect(await send()).toEqual({ ok: false, error: "You are viewing as this tutor." });
    expect((await send("   ")).ok).toBe(false);
    expect(m.insert).not.toHaveBeenCalled();
  });
});
