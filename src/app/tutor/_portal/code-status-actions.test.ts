// An outside tutor's status, written, sent and kept: only for a student on their own code, only while their
// plan is active, only so many in a day, never kept twice, and never while an admin is only looking.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  writer: vi.fn(),
  rights: vi.fn(),
  last: null as { body: string } | null,
  insert: vi.fn(),
  update: vi.fn(),
  mail: vi.fn(),
  take: vi.fn(),
  giveBack: vi.fn(),
  write: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: m.mail } },
}));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: m.take }));
vi.mock("@/lib/tutor-portal/student", () => ({
  loadStudentView: vi.fn(async () => ({ first: "Leo" })),
}));
vi.mock("@/lib/tutor-portal/code-status", () => ({
  codeStatusInput: (...a: unknown[]) => a,
  MOST_HOMEWORK: 3,
  MOST_TAUGHT: 4,
}));
vi.mock("@/lib/tutor-portal/status-ai", () => ({ writeStatus: m.write }));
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
        update: (row: unknown) => (m.update(row), q),
        is: async () => ({ error: null }),
      };
      return q;
    },
  }),
}));

import {
  actionKeepCodeStatus,
  actionSendCodeStatus,
  actionWriteCodeStatus,
} from "./code-status-actions";

const send = (text = "Leo worked on circles.") =>
  actionKeepCodeStatus({ studentClerkId: "c-leo", text });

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
  m.write.mockResolvedValue({ subject: "s", text: "Written." });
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

describe("sending a status", () => {
  const mail = (more = {}) =>
    actionSendCodeStatus({
      studentClerkId: "c-leo",
      email: "Parent@Example.com ",
      subject: "Leo Status (12/5)",
      text: "Leo worked on circles.",
      ...more,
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
  });

  it("says so when it didn't go, keeps nothing, and gives the try back", async () => {
    m.mail.mockResolvedValue({ data: null, error: { message: "no" } });
    expect((await mail()).ok).toBe(false);
    expect(m.insert).not.toHaveBeenCalled();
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

describe("writing a status from notes", () => {
  const write = (more = {}) =>
    actionWriteCodeStatus({
      studentClerkId: "c-leo",
      start: "2026-12-05T16:30:00.000Z",
      minutes: 60,
      zone: "America/Chicago",
      taught: ["Radians"],
      homework: [],
      notes: "Got the hang of it.",
      ...more,
    });

  it("answers with the words", async () => {
    expect(await write()).toEqual({ ok: true, value: "Written." });
  });

  it("gives the try back when nothing usable came", async () => {
    m.write.mockResolvedValue(null);
    expect((await write()).ok).toBe(false);
    expect(m.giveBack).toHaveBeenCalledOnce();
  });

  it("spends nothing without notes, past the limit, or on a made-up time zone", async () => {
    expect((await write({ notes: "  " })).ok).toBe(false);
    expect((await write({ zone: "Mars/Crater" })).ok).toBe(false);
    m.take.mockResolvedValue({ ok: false, why: "limit" });
    expect((await write()).ok).toBe(false);
    expect(m.write).not.toHaveBeenCalled();
  });
});
