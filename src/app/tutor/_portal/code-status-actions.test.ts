// An outside tutor's status, sent and kept: only for a student on their own code, only while their plan is
// active, only so many in a day, never kept twice, and never while an admin is only looking. Kept, it marks
// its session and clears the lesson it was about.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  writer: vi.fn(),
  rights: vi.fn(),
  last: null as { body?: string; parent_email?: string } | null,
  insert: vi.fn(),
  update: vi.fn(),
  mail: vi.fn(),
  take: vi.fn(),
  giveBack: vi.fn(),
  cleared: vi.fn(),
  marked: vi.fn(),
  draft: vi.fn(),
  emailed: vi.fn(),
  reopen: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: m.mail } },
}));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: m.take }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-portal/own-status-kept", () => ({
  markOwnStatusSent: m.marked,
  keepOwnDraft: m.draft,
  ownStatusEmailed: m.emailed,
  reopenOwnStatus: m.reopen,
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
        not: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: m.last }),
        insert: m.insert,
        update: (row: unknown) => (m.update(row), q),
        is: () => Object.assign(Promise.resolve({ error: null }), { maybeSingle: q.maybeSingle }),
        delete: () => (m.cleared(), q),
      };
      return q;
    },
  }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import {
  actionKeepCodeDraft,
  actionKeepCodeStatus,
  actionReopenCodeStatus,
  actionSendCodeStatus,
} from "./code-status-actions";

const SESSION = "11111111-1111-4111-8111-111111111111";
const MARK = { by: "22222222-2222-4222-8222-222222222222", n: 3 };

const send = (text = "Leo worked on circles.") =>
  actionKeepCodeStatus({ studentClerkId: "c-leo", text, how: "copy" });

beforeEach(() => {
  vi.clearAllMocks();
  m.last = null;
  m.writer.mockResolvedValue({
    kind: "affiliate",
    clerkId: "c-priya",
    userId: "u-priya",
    name: "Priya Shah",
    email: "priya@example.com",
  });
  m.take.mockResolvedValue({ ok: true, left: 1, giveBack: m.giveBack });
  m.mail.mockResolvedValue({ data: { id: "msg-1" }, error: null });
  m.rights.mockResolvedValue({ allowed: true, capabilities: new Set(["assign"]) });
  m.insert.mockResolvedValue({ error: null });
  m.draft.mockResolvedValue("kept");
  m.reopen.mockResolvedValue(true);
  m.emailed.mockResolvedValue(false);
});

describe("keeping the changes to a status not sent yet", () => {
  const change = (more = {}) =>
    actionKeepCodeDraft({
      studentClerkId: "c-leo",
      sessionId: SESSION,
      text: "Leo did well.",
      homework: null,
      mark: MARK,
      seen: null,
      ...more,
    });

  it("keeps them on their session, and nothing once all are taken back", async () => {
    expect((await change()).ok).toBe(true);
    const who = { tutorUserId: "u-priya", studentUserId: "u-leo" };
    const words = { text: "Leo did well.", homework: null };
    expect(m.draft).toHaveBeenCalledWith(who, SESSION, words, MARK, null);
    m.draft.mockResolvedValue("failed");
    expect((await change()).ok).toBe(false);
  });

  it("answers the words another page saved since, and says when it has gone", async () => {
    const newer = { text: "Later words.", homework: null, by: "other", n: 1 };
    m.draft.mockResolvedValueOnce({ newer });
    expect(await change()).toEqual({ ok: true, value: newer });
    m.draft.mockResolvedValueOnce("sent");
    expect(await change()).toEqual({ ok: false, error: "This status has already been sent." });
  });

  it("refuses homework that is no skill, a student off the code and an admin only looking", async () => {
    expect((await change({ homework: ["Anything"] })).ok).toBe(false);
    m.rights.mockResolvedValueOnce({ allowed: false, capabilities: new Set() });
    expect((await change()).ok).toBe(false);
    m.writer.mockResolvedValueOnce("You are viewing as this tutor.");
    expect((await change()).ok).toBe(false);
    expect(m.draft).not.toHaveBeenCalled();
    expect((await change({ homework: [SKILLS72[0].name] })).ok).toBe(true);
  });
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

  it("marks the session it was about, and clears the lesson", async () => {
    await actionKeepCodeStatus({
      studentClerkId: "c-leo",
      text: "Done.",
      sessionId: SESSION,
      how: "mail",
    });
    expect(m.marked).toHaveBeenCalledWith("u-priya", SESSION, "Done.", "mail");
    expect(m.cleared).toHaveBeenCalledOnce();
  });

  it("leaves the lesson and the session alone when it wasn't kept", async () => {
    m.insert.mockResolvedValue({ error: { message: "no" } });
    const r = await actionKeepCodeStatus({
      studentClerkId: "c-leo",
      text: "Done.",
      sessionId: SESSION,
      how: "copy",
    });
    expect(r.ok).toBe(false);
    expect(m.marked).not.toHaveBeenCalled();
    expect(m.cleared).not.toHaveBeenCalled();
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

describe("opening one again that was copied and never sent", () => {
  const open = () =>
    actionReopenCodeStatus({ studentClerkId: "c-leo", sessionId: SESSION, mark: MARK });
  it("does so for the tutor's own student only, and says when it didn't", async () => {
    expect((await open()).ok).toBe(true);
    expect(m.reopen).toHaveBeenCalledWith(
      { tutorUserId: "u-priya", studentUserId: "u-leo" },
      SESSION,
      MARK
    );
    m.reopen.mockResolvedValueOnce(false);
    expect((await open()).ok).toBe(false);
    m.reopen.mockClear();
    m.rights.mockResolvedValue({ allowed: false, capabilities: new Set() });
    expect((await open()).ok).toBe(false);
    expect(m.reopen).not.toHaveBeenCalled();
  });
});

describe("sending a status", () => {
  it("never sends one twice", async () => {
    m.emailed.mockResolvedValue(true);
    expect(await mail()).toEqual({ ok: false, error: "This status has already been sent." });
    expect(m.mail).not.toHaveBeenCalled();
  });

  const mail = (more = {}) =>
    actionSendCodeStatus({
      studentClerkId: "c-leo",
      email: "Parent@Example.com ",
      subject: "Leo Status (12/5)",
      text: "Leo worked on circles.",
      sessionId: SESSION,
      ...more,
    });

  it("sends nothing while it can't tell whether it was sent", async () => {
    m.emailed.mockRejectedValue(new Error("down"));
    expect((await mail()).ok).toBe(false);
    expect(m.mail).not.toHaveBeenCalled();
  });

  it("goes from Karman with the tutor's name, answers to the tutor, and is remembered", async () => {
    expect((await mail()).ok).toBe(true);
    expect(m.mail).toHaveBeenCalledWith({
      from: "Priya Shah via Karman <hello@karmanprep.com>",
      to: ["parent@example.com"],
      subject: "Leo Status (12/5)",
      text: "Leo worked on circles.",
      replyTo: "priya@example.com",
    });
    expect(m.update).toHaveBeenCalledWith({ parent_email: "parent@example.com" });
    expect(m.insert).toHaveBeenCalledOnce();
    expect(m.marked).toHaveBeenCalledWith("u-priya", SESSION, "Leo worked on circles.", "karman");
  });

  it("says so when it didn't go, keeps nothing, and gives the try back", async () => {
    m.mail.mockResolvedValue({ data: null, error: { message: "no" } });
    expect((await mail()).ok).toBe(false);
    expect(m.insert).not.toHaveBeenCalled();
    expect(m.marked).not.toHaveBeenCalled();
    expect(m.giveBack).toHaveBeenCalledOnce();
  });

  it("counts a changed address (the last one saved, joined again or not), and not a first one or the same one", async () => {
    const counted = () => m.take.mock.calls.filter(([k]) => k === "status-address:c-priya").length;
    expect((await mail()).ok).toBe(true);
    m.last = { parent_email: "parent@example.com" };
    expect((await mail()).ok).toBe(true);
    expect(counted()).toBe(0);
    m.last = { parent_email: "other@example.com" };
    expect((await mail()).ok).toBe(true);
    expect(counted()).toBe(1);
    m.mail.mockClear();
    m.update.mockClear();
    m.take.mockImplementation(async (key: string) =>
      key.startsWith("status-address:")
        ? { ok: false, why: "limit" }
        : { ok: true, left: 1, giveBack: m.giveBack }
    );
    expect((await mail()).ok).toBe(false);
    expect(m.mail).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
    expect(m.giveBack).toHaveBeenCalledOnce();
  });

  it("sends nothing to a bad address, past the day's limit, or for another tutor's student", async () => {
    expect((await mail({ email: "not an address" })).ok).toBe(false);
    m.take.mockResolvedValue({ ok: false, why: "limit" });
    expect((await mail()).ok).toBe(false);
    m.rights.mockResolvedValue({ allowed: false, capabilities: new Set() });
    expect((await mail()).ok).toBe(false);
    expect(m.mail).not.toHaveBeenCalled();
  });
});
