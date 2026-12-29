// A student's chat pause, for the tutor who teaches them now and nobody else. In-memory database, made-up
// people: maya is in tina's class, omar is ben's Private student, zed teaches neither.
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  as: null as string | null,
  viewing: false,
  down: "",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => ({ userId: t.as && `c_${t.as}` }),
}));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId, isImpersonating: t.viewing }),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({
  resolveAffiliateManagement: async () => ({
    allowed: true,
    capabilities: new Set(["view_progress"]),
  }),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () =>
      memorySupabase(t.tables, { fails: (table) => table === t.down }).client,
  };
});
import { getStanding } from "@/lib/chat/standing";
import { applyConsequence } from "@/lib/chat/standing";
import { chatMarksOf } from "@/lib/tutor-portal/chat-marks";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { actionEndPause, actionPause, actionSeeWarning } from "./pause-actions";

const AT = "2026-12-28T15:00:00.000Z";
const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  first_name: id[0].toUpperCase() + id.slice(1),
  last_name: "Lee",
  email: `${id}@example.com`,
  time_zone: null,
});
const pause = (user_id: string, reason = "integrity") => ({
  user_id,
  integrity_strikes: 2,
  paused_at: AT,
  paused_reason: reason,
});
const stopped = (over: Record<string, unknown>) => ({
  sender_id: "maya",
  moderation_status: "rejected",
  content: "the answer to 4 is B",
  media_urls: [],
  question: null,
  created_at: "2026-12-28T14:59:59.000Z",
  ...over,
});
beforeEach(() => {
  t.as = "tina";
  t.viewing = false;
  t.down = "";
  t.tables = {
    users: [
      person("maya", "student"),
      person("ana", "student"),
      person("omar", "student"),
      person("tina", "tutor"),
      person("ben", "tutor"),
      person("zed", "tutor"),
      person("out", "affiliate_tutor"),
      person("boss", "admin"),
    ],
    cohorts: [{ id: "class", tutor_user_id: "tina", archived_at: null }],
    cohort_members: ["maya", "ana"].map((user_id) => ({
      user_id,
      cohort_id: "class",
      left_at: null,
    })),
    cohort_homework: [],
    tutor_assignments: [
      { id: "a1", tutor_user_id: "ben", student_user_id: "omar", ended_at: null },
    ],
    chat_channels: [{ id: "room", cohort_id: "class" }],
    chat_standing: [pause("maya"), pause("omar", "content")],
    chat_messages: [stopped({ id: "m1", channel_id: "room" })],
    direct_messages: [],
  };
});
const see = (who: string) => actionPause({ clerkId: `c_${who}` });
const end = (who: string, pausedAt = AT) => actionEndPause({ clerkId: `c_${who}`, pausedAt });
const paused = async (who: string) => (await getStanding(who)).paused;

describe("seeing a pause", () => {
  it("tells the class's tutor why, and the message that began it", async () => {
    expect(await see("maya")).toEqual({
      ok: true,
      value: {
        first: "Maya",
        reason: "integrity",
        pausedAt: AT,
        began: { said: "the answer to 4 is B" },
      },
    });
  });

  it("tells a Private tutor too, and nothing of a student who is not paused", async () => {
    t.as = "ben";
    expect(await see("omar")).toMatchObject({ value: { reason: "content", began: null } });
    t.as = "tina";
    expect(await see("ana")).toEqual({ ok: true, value: null });
  });

  it("never shows a private message between classmates, only that it was one", async () => {
    const later = { created_at: "2026-12-28T14:59:59.500Z" };
    t.tables.direct_messages = [stopped({ id: "d1", recipient_id: "ana", ...later })];
    expect(await see("maya")).toMatchObject({ value: { began: "private" } });
    // written to this tutor, they can read it; an admin reads either
    t.tables.direct_messages[0].recipient_id = "tina";
    expect(await see("maya")).toMatchObject({ value: { began: { said: expect.any(String) } } });
    t.tables.direct_messages[0].recipient_id = "ana";
    t.as = "boss";
    expect(await see("maya")).toMatchObject({ value: { began: { said: expect.any(String) } } });
  });

  it("does not show one from a class another tutor leads", async () => {
    t.tables.cohorts.push({ id: "old", tutor_user_id: "zed", archived_at: null });
    t.tables.chat_channels.push({ id: "other", cohort_id: "old" });
    t.tables.chat_messages[0].channel_id = "other";
    expect(await see("maya")).toMatchObject({ value: { began: null } });
  });

  it("says a photo or a question when there are no words, and nothing of an older message", async () => {
    Object.assign(t.tables.chat_messages[0], { content: "", media_urls: ["a.jpg"] });
    expect(await see("maya")).toMatchObject({ value: { began: { sent: "photo" } } });
    t.tables.chat_messages[0].question = { prompt: "x" };
    expect(await see("maya")).toMatchObject({ value: { began: { sent: "question" } } });
    t.tables.chat_messages[0].created_at = "2026-12-28T12:00:00.000Z";
    expect(await see("maya")).toMatchObject({ value: { began: null } });
  });

  it("an outside tutor is told nothing, and ends nothing", async () => {
    t.as = "out";
    expect(await see("maya")).toEqual({ ok: true, value: null });
    expect((await end("maya")).ok).toBe(false);
    expect(await paused("maya")).toBe(true);
  });
});

describe("letting a student back in", () => {
  it("ends the pause, starts the count again and keeps who looked", async () => {
    expect(await end("maya")).toEqual({ ok: true, value: undefined });
    expect(await getStanding("maya")).toEqual({ strikes: 0, paused: false });
    expect(t.tables.chat_standing[0]).toMatchObject({ reviewed_by: "tina", paused_reason: null });
    expect(await paused("omar")).toBe(true);
  });

  it("is for the tutor who teaches them now", async () => {
    const no = { ok: false, error: "This student isn't one of yours." };
    for (const who of ["zed", "ben"]) {
      t.as = who;
      expect(await see("maya")).toEqual(no);
      expect(await end("maya")).toEqual(no);
    }
    t.as = "ben";
    t.tables.tutor_assignments[0].ended_at = AT;
    expect(await end("omar")).toEqual(no);
    t.as = "tina";
    t.tables.cohort_members[0].left_at = AT;
    expect(await end("maya")).toEqual(no);
    expect([await paused("maya"), await paused("omar")]).toEqual([true, true]);
  });

  it("is not for a student, a visitor, or an admin only viewing as the tutor", async () => {
    for (const who of ["maya", "ana", null]) {
      t.as = who;
      expect((await see("maya")).ok).toBe(false);
      expect((await end("maya")).ok).toBe(false);
    }
    t.as = "tina";
    t.viewing = true;
    expect((await see("maya")).ok).toBe(true);
    expect((await end("maya")).ok).toBe(false);
    expect(await paused("maya")).toBe(true);
  });

  it("never ends a pause the tutor has not seen", async () => {
    t.tables.chat_standing[0].paused_at = "2026-12-28T18:00:00.000Z";
    expect((await end("maya")).ok).toBe(false);
    expect(await paused("maya")).toBe(true);
    // nor clears a warning of a student who is not paused
    t.tables.chat_standing[0] = { ...pause("maya"), integrity_strikes: 1, paused_at: null };
    expect((await end("maya")).ok).toBe(false);
    expect((await getStanding("maya")).strikes).toBe(1);
  });

  it("takes only a student and a time", async () => {
    for (const bad of [{}, { clerkId: "" }, { clerkId: "c_maya" }, { clerkId: 4, pausedAt: AT }])
      expect((await actionEndPause(bad as never)).ok).toBe(false);
    expect((await end("maya", "yesterday")).ok).toBe(false);
    expect((await actionPause({} as never)).ok).toBe(false);
  });
});

describe("what Today shows", () => {
  const marks = (...who: string[]) => chatMarksOf(who.map((id) => ({ id }) as RosterStudent));
  const warn = () => applyConsequence("ana", { kind: "strike" });
  const got = (at: string) => actionSeeWarning({ clerkId: "c_ana", at });

  it("a pause until it ends, for the students asked about only", async () => {
    expect(await marks("maya", "ana")).toEqual([
      { studentId: "maya", kind: "paused", at: AT, reason: "integrity" },
    ]);
    await end("maya");
    expect(await marks("maya", "ana")).toEqual([]);
    expect(await marks()).toEqual([]);
  });

  it("a first warning until the tutor has read of it, and it still counts", async () => {
    await warn();
    const [mark] = await marks("ana");
    expect(mark).toMatchObject({ studentId: "ana", kind: "warned" });
    expect(await got(mark.at)).toEqual({ ok: true, value: undefined });
    expect(await marks("ana")).toEqual([]);
    expect((await getStanding("ana")).strikes).toBe(1);
    // the next one pauses, and is there again
    await warn();
    expect(await marks("ana")).toMatchObject([{ kind: "paused" }]);
  });

  it("another tutor, an outside tutor, or one only looking cannot put it away", async () => {
    await warn();
    const [mark] = await marks("ana");
    for (const who of ["zed", "out"]) {
      t.as = who;
      expect((await got(mark.at)).ok).toBe(false);
    }
    t.as = "tina";
    t.viewing = true;
    expect((await got(mark.at)).ok).toBe(false);
    t.viewing = false;
    expect((await got("yesterday")).ok).toBe(false);
    // one that has changed since the page was read is not put away unread
    expect((await got("2026-12-01T00:00:00.000Z")).ok).toBe(false);
    expect(await marks("ana")).toHaveLength(1);
  });

  it("nothing when it cannot be read, and the rest of Today opens", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.down = "chat_standing";
    expect(await marks("maya")).toEqual([]);
  });
});
