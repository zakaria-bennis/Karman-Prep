// The parent portal's refusals: each action acts only for the signed-in parent's own students, and
// checks its input before anything is read or written.
import { beforeEach, describe, expect, it, vi } from "vitest";

const LINKED = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";
const ctx = {
  viewer: { userId: "p1", clerkId: "c1", firstName: "Rachel", email: "r@karman.local" },
  isAdmin: false,
  children: [{ id: LINKED, clerkId: "s1", firstName: "Maya", name: "Maya Johnson" }],
};

const postFamilyMessage = vi.fn();
const claimWithCode = vi.fn();
const saveDailyEmailChoice = vi.fn();
const saveParentTimeZone = vi.fn();
const saveAlertPrefs = vi.fn();
const disconnectParentStudent = vi.fn();
const cancelStudentInvite = vi.fn();
const from = vi.fn();

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/parent/server", () => ({
  requireParentContext: vi.fn(async () => ctx),
  sessionsFor: vi.fn(async () => ({ upcoming: [], past: [] })),
}));
vi.mock("@/lib/parent/messages", () => ({ postFamilyMessage, saveAlertPrefs }));
vi.mock("@/lib/parent/invites", () => ({ claimWithCode }));
vi.mock("@/lib/parent/daily-email-settings", () => ({ saveDailyEmailChoice, saveParentTimeZone }));
vi.mock("@/lib/parent/student-invites", () => ({
  disconnectParentStudent,
  cancelStudentInvite,
  createStudentInvite: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from }) }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from }) }));
vi.mock("@/lib/billing-portal/stripe", () => ({
  createTestCustomer: vi.fn(),
  customerPortalUrl: vi.fn(),
  isPlaceholderCustomer: () => false,
  mayCreateTestCustomer: () => false,
}));
vi.mock("@/lib/message-assistant/claude", () => ({ claudeAssistant: vi.fn() }));
vi.mock("@/lib/message-assistant/server", () => ({
  isAssistantOn: () => false,
  readFamily: vi.fn(),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn(async () => ({ userId: null })) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: vi.fn(),
  resolveEffectiveRole: vi.fn(),
}));

const actions = await import("./actions");
const invites = await import("./invite-actions");

beforeEach(() => {
  vi.clearAllMocks();
  ctx.isAdmin = false;
});

describe("sendMessageAction", () => {
  it("refuses a student who is not the parent's", async () => {
    const r = await actions.sendMessageAction({ studentId: OTHER, kind: "message", body: "Hi" });
    expect(r.ok).toBe(false);
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("refuses an empty message and a request with no session", async () => {
    expect(
      (await actions.sendMessageAction({ studentId: LINKED, kind: "message", body: " " })).ok
    ).toBe(false);
    expect(
      (await actions.sendMessageAction({ studentId: LINKED, kind: "move_session", body: "Later" }))
        .ok
    ).toBe(false);
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("refuses a session that is not coming up for this student", async () => {
    const r = await actions.sendMessageAction({
      studentId: LINKED,
      kind: "move_session",
      sessionId: OTHER,
      body: "Later",
    });
    expect(r).toEqual({ ok: false, text: "That session isn't coming up anymore. Pick another." });
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("sends for the parent's own student", async () => {
    const r = await actions.sendMessageAction({ studentId: LINKED, kind: "message", body: "Hi" });
    expect(r.ok).toBe(true);
    expect(postFamilyMessage).toHaveBeenCalledWith(
      expect.objectContaining({ parentUserId: "p1", studentUserId: LINKED, authorRole: "parent" })
    );
  });
});

describe("openBillingAction", () => {
  it("refuses a student who is not the parent's, before reading anything", async () => {
    const r = await actions.openBillingAction(OTHER);
    expect(r.ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });

  it("refuses an id that is not an id", async () => {
    expect((await actions.openBillingAction("'; drop table users")).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("linkWithCodeAction", () => {
  it("refuses an admin account", async () => {
    ctx.isAdmin = true;
    expect((await actions.linkWithCodeAction("K7Q2MP4X")).ok).toBe(false);
    expect(claimWithCode).not.toHaveBeenCalled();
  });

  it("refuses a code of the wrong shape without trying it", async () => {
    expect((await actions.linkWithCodeAction("hello")).ok).toBe(false);
    expect(claimWithCode).not.toHaveBeenCalled();
  });

  it("passes the limit's answer on", async () => {
    claimWithCode.mockResolvedValueOnce({ outcome: "limit" });
    const r = await actions.linkWithCodeAction("K7Q2-MP4X");
    expect(claimWithCode).toHaveBeenCalledWith("K7Q2MP4X", "p1");
    expect(r.ok).toBe(false);
  });
});

describe("settings", () => {
  it("refuses a daily email time or zone not on the lists", async () => {
    expect(
      (await actions.saveDailyEmailAction({ time: "03:00", zone: "America/Chicago" })).ok
    ).toBe(false);
    expect((await actions.saveDailyEmailAction({ time: "19:30", zone: "Mars/Base" })).ok).toBe(
      false
    );
    expect(saveDailyEmailChoice).not.toHaveBeenCalled();
  });

  it("refuses alert choices that are not yes or no", async () => {
    const bad = { lateHomework: "yes", missedSession: true } as unknown as {
      lateHomework: boolean;
      missedSession: boolean;
    };
    expect((await actions.saveAlertsAction(bad)).ok).toBe(false);
    expect(saveAlertPrefs).not.toHaveBeenCalled();
  });
});

describe("invite actions", () => {
  it("refuses to disconnect a student who is not the parent's", async () => {
    expect((await invites.disconnectStudentAction(OTHER)).ok).toBe(false);
    expect(disconnectParentStudent).not.toHaveBeenCalled();
  });

  it("refuses to cancel with an id that is not an id", async () => {
    expect((await invites.cancelStudentInviteAction("nope")).ok).toBe(false);
    expect(cancelStudentInvite).not.toHaveBeenCalled();
  });

  it("cancels only through the parent's own id", async () => {
    cancelStudentInvite.mockResolvedValueOnce(true);
    await invites.cancelStudentInviteAction(OTHER);
    expect(cancelStudentInvite).toHaveBeenCalledWith("p1", OTHER);
  });
});
