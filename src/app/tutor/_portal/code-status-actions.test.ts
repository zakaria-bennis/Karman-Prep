// An outside tutor's status, sent and kept: only for a student on their own code, only while their plan is
// active, only so many in a day, never kept twice, and never while an admin is only looking. Kept, it marks
// its session and clears the lesson it was about.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  writer: vi.fn(),
  rights: vi.fn(),
  last: null as { body?: string; parent_email?: string } | null,
  session: null as { studentId: string | null; start: string } | null,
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
  untold: vi.fn(async () => true),
  assign: vi.fn(),
  takeBack: vi.fn(async () => {}),
  given: vi.fn(async (): Promise<string[]> => []),
}));
vi.mock("./actions", () => ({ actionAssign: m.assign }));
vi.mock("@/lib/tutor-portal/give", async (real) => ({
  ...(await real<object>()),
  takeBackPress: m.takeBack,
  givenByPress: m.given,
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
  untold: m.untold,
  noteId: () => "note-1",
}));
vi.mock("@/lib/tutor-portal/own-sessions", () => ({
  ownSessionById: async () => m.session,
  ownSessions: async () => [],
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: m.writer,
  userIdOf: vi.fn(async () => "u-leo"),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: m.rights }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        not: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: table === "users" ? { first_name: "Leo" } : m.last }),
        upsert: m.insert,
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
  m.session = { studentId: "u-leo", start: "2026-12-06T02:00:00Z" };
  m.writer.mockResolvedValue({
    kind: "affiliate",
    clerkId: "c-priya",
    userId: "u-priya",
    name: "Priya Shah",
    email: "priya@example.com",
    zone: "America/Chicago",
  });
  m.take.mockResolvedValue({ ok: true, left: 1, giveBack: m.giveBack });
  m.mail.mockResolvedValue({ data: { id: "msg-1" }, error: null });
  m.rights.mockResolvedValue({ allowed: true, capabilities: new Set(["assign"]) });
  m.insert.mockResolvedValue({ error: null });
  m.draft.mockResolvedValue("kept");
  m.reopen.mockResolvedValue(true);
  m.marked.mockResolvedValue(true);
  m.emailed.mockResolvedValue(false);
  m.assign.mockResolvedValue({ ok: true, value: 1 });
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
    const words = { text: "Leo did well.", homework: null, next: null };
    expect(m.draft).toHaveBeenCalledWith(who, SESSION, words, MARK, null);
    m.draft.mockResolvedValue("failed");
    expect((await change()).ok).toBe(false);
  });

  it("answers the words another page saved since, and says when it has gone", async () => {
    const newer = { text: "Later words.", homework: null, by: "other", n: 1 };
    m.draft.mockResolvedValueOnce({ newer });
    expect(await change()).toEqual({ ok: true, value: { newer } });
    const sent = { at: "2027-01-04T18:00:00Z", text: "Went.", how: "karman" };
    m.draft.mockResolvedValueOnce({ sent });
    expect(await change()).toEqual({ ok: true, value: { sent } });
  });

  it("keeps the words whatever is named: no skill of ours, or more than a status can set", async () => {
    const all = SKILLS72.slice(0, 5).map((k) => k.name);
    expect((await change({ homework: ["Anything", ...all] })).ok).toBe(true);
    expect(m.draft.mock.calls[0][2]).toMatchObject({ text: "Leo did well.", homework: all });
  });

  it("refuses a student off the code and an admin only looking", async () => {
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
    expect(m.insert).toHaveBeenCalledWith(
      {
        ...{ id: "note-1", student_user_id: "u-leo", tutor_user_id: "u-priya" },
        ...{ body: "Leo worked on circles.", created_at: expect.any(String) },
      },
      { onConflict: "id" }
    );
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

  it("keeps no words the parents never got, from a page left open after it was emailed", async () => {
    const about = { studentClerkId: "c-leo", text: "Other.", sessionId: SESSION } as const;
    m.emailed.mockResolvedValueOnce(true);
    expect(await actionKeepCodeStatus({ ...about, how: "copy" })).toEqual({
      ok: false,
      error: "This status has already been sent.",
    });
    m.emailed.mockRejectedValueOnce(new Error("down"));
    expect((await actionKeepCodeStatus({ ...about, how: "mail" })).ok).toBe(false);
    expect(m.marked).not.toHaveBeenCalled();
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("leaves the lesson alone when its session wasn't marked", async () => {
    m.marked.mockResolvedValue(false);
    const r = await actionKeepCodeStatus({
      studentClerkId: "c-leo",
      text: "Done.",
      sessionId: SESSION,
      how: "copy",
    });
    expect(r.ok).toBe(false);
    expect(m.insert).not.toHaveBeenCalled();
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
    actionReopenCodeStatus({
      studentClerkId: "c-leo",
      sessionId: SESSION,
      text: "Copied.",
      mark: MARK,
    });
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

it("takes back only the note when the words were about no session", async () => {
  const r = await actionReopenCodeStatus({ studentClerkId: "c-leo", text: "Copied.", mark: MARK });
  expect(r.ok).toBe(true);
  expect(m.untold).toHaveBeenCalledWith(
    { tutorUserId: "u-priya", studentUserId: "u-leo" },
    "Copied."
  );
  expect(m.reopen).not.toHaveBeenCalled();
});

describe("sending a status", () => {
  it("goes once for its session, whatever two pages press at once", async () => {
    await mail();
    await mail({ text: "Other words." });
    const [one, two] = m.mail.mock.calls.map((c) => c[1].idempotencyKey);
    expect(one).toMatch(/^own-status:/);
    expect(two).toBe(one);
    m.marked.mockClear();
    await mail();
    m.mail.mockResolvedValueOnce({ data: null, error: { name: "invalid_idempotent_request" } });
    expect(await mail()).toEqual({ ok: false, error: "This status has already been sent." });
    m.mail.mockResolvedValueOnce({ data: null, error: { name: "concurrent_idempotent_requests" } });
    expect(await mail()).toEqual({
      ok: false,
      error: "Another page is sending this status now.",
    });
    // the one that went under other words is marked too, without them
    expect(m.marked.mock.calls.map((c) => c[2])).toEqual(["Leo worked on circles.", null]);
  });

  it("tries again to mark one that went, and says it went either way", async () => {
    m.marked.mockResolvedValue(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await mail()).ok).toBe(true);
    expect(m.marked).toHaveBeenCalledTimes(2);
  });

  it("goes once from two pages when it is about no session, and other words are another one", async () => {
    await mail({ sessionId: undefined });
    await mail({ sessionId: undefined });
    await mail({ sessionId: undefined, text: "Leo worked on lines." });
    const [a, b, c] = m.mail.mock.calls.map((call) => call[1]?.idempotencyKey);
    expect(a).toMatch(/^own-status:/);
    expect(b).toBe(a);
    expect(c).not.toBe(a);
  });

  it("asks about the session of this very student", async () => {
    await mail();
    expect(m.emailed).toHaveBeenCalledWith(
      { tutorUserId: "u-priya", studentUserId: "u-leo" },
      SESSION
    );
  });

  it("never sends one twice", async () => {
    m.emailed.mockResolvedValue(true);
    expect(await mail()).toEqual({ ok: false, error: "This status has already been sent." });
    expect(m.mail).not.toHaveBeenCalled();
  });

  const mail = (more = {}) =>
    actionSendCodeStatus({
      studentClerkId: "c-leo",
      email: "Parent@Example.com ",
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
    expect(m.mail).toHaveBeenCalledWith(
      {
        from: "Priya Shah via Karman <hello@karmanprep.com>",
        to: ["parent@example.com"],
        subject: "Leo Status (12/5)",
        text: "Leo worked on circles.",
        replyTo: "priya@example.com",
      },
      expect.anything()
    );
    expect(m.update).toHaveBeenCalledWith({ parent_email: "parent@example.com" });
    expect(m.insert).toHaveBeenCalledOnce();
    expect(m.marked).toHaveBeenCalledWith("u-priya", SESSION, "Leo worked on circles.", "karman");
  });

  it("writes its subject here: the student, and the day of the session or the one picked", async () => {
    const subjects = () => m.mail.mock.calls.map(([x]) => x.subject);
    const page = { subject: "Other words", start: "2026-12-07T18:00:00Z", zone: "America/Chicago" };
    await mail(page);
    await mail({ ...page, sessionId: undefined });
    // a session that is another student's gives no day
    m.session = { studentId: "u-mia", start: "2026-12-20T18:00:00Z" };
    await mail(page);
    expect(subjects()).toEqual(["Leo Status (12/5)", "Leo Status (12/7)", "Leo Status (12/7)"]);
  });

  it("says so when it didn't go, keeps nothing, and gives the try back", async () => {
    m.mail.mockResolvedValue({ data: null, error: { name: "validation_error", message: "no" } });
    expect((await mail()).ok).toBe(false);
    expect(m.insert).not.toHaveBeenCalled();
    expect(m.marked).not.toHaveBeenCalled();
    expect(m.giveBack).toHaveBeenCalledOnce();
  });

  it("counts a student's first address and a changed one, each to its own limit, and not the same one", async () => {
    const count = (key: string) => m.take.mock.calls.filter(([k]) => k === key).length;
    const counted = () => count("status-address:c-priya");
    expect((await mail()).ok).toBe(true);
    expect(count("status-new-address:c-priya")).toBe(1);
    m.last = { parent_email: "parent@example.com" };
    expect((await mail()).ok).toBe(true);
    expect(counted()).toBe(0);
    expect(count("status-new-address:c-priya")).toBe(1);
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

  it("lets ten new families through on a first evening, and stops before every status of a day is one", async () => {
    const used = new Map<string, number>();
    m.take.mockImplementation(async (key: string, most: number) => {
      const n = (used.get(key) ?? 0) + 1;
      used.set(key, n);
      return n > most
        ? { ok: false, why: "limit" }
        : { ok: true, left: most - n, giveBack: m.giveBack };
    });
    const sent = async (n: number) => {
      let ok = 0;
      for (let i = 0; i < n; i++) if ((await mail({ email: `p${i}@example.com` })).ok) ok++;
      return ok;
    };
    expect(await sent(10)).toBe(10);
    expect(await sent(30)).toBe(5);
    expect((await mail()).ok).toBe(false);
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

describe("the homework an email names", () => {
  const homework = { skillIds: [SKILLS72[0].id], dueOn: "2027-01-11" };
  const mail = () =>
    actionSendCodeStatus({
      ...{ studentClerkId: "c-leo", text: "Leo worked on circles.", sessionId: SESSION },
      ...{ email: "parent@example.com", homework },
    });

  it("is set with it", async () => {
    expect(await mail()).toEqual({ ok: true, value: { value: 1 } });
    expect(m.assign).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ studentClerkId: "c-leo", ...homework })
    );
    expect(m.takeBack).not.toHaveBeenCalled();
  });

  it("is not set when the email is refused before it goes", async () => {
    m.emailed.mockResolvedValue(true);
    expect((await mail()).ok).toBe(false);
    m.emailed.mockResolvedValue(false);
    m.take.mockResolvedValue({ ok: false });
    expect((await mail()).ok).toBe(false);
    expect(m.assign).not.toHaveBeenCalled();
  });

  it("is taken back when the email did not go", async () => {
    m.mail.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", message: "" } });
    expect((await mail()).ok).toBe(false);
    expect(m.takeBack).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "u-leo", send: SESSION }),
      []
    );
  });

  it("stays when another page's email went meanwhile", async () => {
    m.mail.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", message: "" } });
    m.emailed.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    expect((await mail()).ok).toBe(false);
    expect(m.takeBack).not.toHaveBeenCalled();
  });

  it("stays when it can't be told whether the email went, and the tutor is told so", async () => {
    const lost = { data: null, error: { name: "application_error", message: "" } };
    m.mail.mockResolvedValue(lost);
    const unsure = {
      ok: false,
      error: expect.stringMatching(/^We couldn't tell if it was sent\./),
    };
    expect(await mail()).toEqual(unsure);
    // asked once more under the same name, and refused: that says nothing of the first
    m.mail.mockResolvedValueOnce(lost);
    m.mail.mockResolvedValueOnce({ data: null, error: { name: "rate_limit_exceeded" } });
    expect(await mail()).toEqual(unsure);
    expect(new Set(m.mail.mock.calls.map((c) => c[1].idempotencyKey)).size).toBe(1);
    expect(m.takeBack).not.toHaveBeenCalled();
    expect(m.marked).not.toHaveBeenCalled();
  });

  it("has gone when the second answer says so", async () => {
    m.mail.mockRejectedValueOnce(new Error("socket hang up"));
    expect(await mail()).toEqual({ ok: true, value: { value: 1 } });
    expect(m.marked).toHaveBeenCalledOnce();
  });

  it("stays when other words of this status went out", async () => {
    m.mail.mockResolvedValue({ data: null, error: { name: "invalid_idempotent_request" } });
    expect(await mail()).toEqual({ ok: false, error: "This status has already been sent." });
    expect(m.takeBack).not.toHaveBeenCalled();
  });

  it("sends nothing when it was not set, and says so", async () => {
    m.assign.mockResolvedValue({ ok: false, error: "The homework wasn't saved. Try again." });
    expect(await mail()).toEqual({
      ok: false,
      error: "The homework wasn't saved. Try again. Nothing was sent.",
    });
    expect(m.mail).not.toHaveBeenCalled();
    expect(m.giveBack).toHaveBeenCalledOnce();
  });
});
