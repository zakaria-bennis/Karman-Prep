// The parent portal's refusals: each action acts only for the signed-in parent's own students, and
// checks its input before anything is read or written.
import { beforeEach, describe, expect, it, vi } from "vitest";

const LINKED = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";
const ctx = {
  viewer: { userId: "p1", clerkId: "c1", firstName: "Rachel", email: "r@karman.local" },
  isAdmin: false,
  viewingAs: false,
  children: [{ id: LINKED, clerkId: "s1", firstName: "Maya", name: "Maya Johnson" }],
};

const postFamilyMessage = vi.fn();
const claimWithCode = vi.fn();
const saveDailyEmailChoice = vi.fn();
const saveAlertPrefs = vi.fn();
const disconnectParentStudent = vi.fn();
const cancelStudentInvite = vi.fn();
const from = vi.fn();
const isPayer = vi.fn();
const customerPortalUrl = vi.fn();

const after = vi.fn();
const parentMessagesToday = vi.fn(async () => 1);
const readFamily = vi.fn(async () => ({ triage: null, draftId: null }));
const assistant = { on: false };
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/parent/server", () => ({
  requireParentContext: vi.fn(async () => ctx),
  sessionsFor: vi.fn(async () => ({ upcoming: [], past: [] })),
}));
vi.mock("@/lib/parent/messages", () => ({
  parentMessagesToday,
  postFamilyMessage,
  saveAlertPrefs,
}));
const parentWrites = vi.fn(async () => "sent");
const sentLately = vi.fn(async (): Promise<string[]> => []);
vi.mock("@/lib/tutor-parent/server", () => ({ parentWrites, sentLately, parentRead: vi.fn() }));
vi.mock("@/lib/parent/invites", () => ({ claimWithCode }));
vi.mock("@/lib/parent/daily-email-settings", () => ({ saveDailyEmailChoice }));
vi.mock("@/lib/parent/student-invites", () => ({
  disconnectParentStudent,
  cancelStudentInvite,
  createStudentInvite: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from }) }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from }) }));
vi.mock("@/lib/billing-portal/stripe", () => ({
  createTestCustomer: vi.fn(),
  customerPortalUrl,
  isPayer,
  isPlaceholderCustomer: () => false,
  mayCreateTestCustomer: () => false,
}));
vi.mock("@/lib/message-assistant/claude", () => ({ claudeAssistant: vi.fn() }));
vi.mock("@/lib/message-assistant/server", () => ({
  isAssistantOn: () => assistant.on,
  readFamily,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn(async () => ({ userId: null })) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: vi.fn(),
  resolveEffectiveRole: vi.fn(),
}));

const actions = await import("./actions");
const { VIEWING_AS } = await import("@/lib/parent/view");
const invites = await import("./invite-actions");

beforeEach(() => {
  vi.clearAllMocks();
  ctx.isAdmin = false;
  ctx.viewingAs = false;
  assistant.on = false;
});

describe("sendMessageAction", () => {
  it("refuses a student who is not the parent's", async () => {
    const r = await actions.sendMessageAction({
      studentId: OTHER,
      to: "support",
      kind: "message",
      body: "Hi",
    });
    expect(r.ok).toBe(false);
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("to the tutor: goes there and not to Karman support, for the parent's own student only", async () => {
    const send = (studentId: string) =>
      actions.sendMessageAction({ studentId, to: "tutor", kind: "message", body: "A refund?" });
    expect((await send(OTHER)).ok).toBe(false);
    expect(parentWrites).not.toHaveBeenCalled();
    // a payment is copied to support behind it: the parent is told the same as for any message
    expect(await send(LINKED)).toEqual({ ok: true, text: "Sent. The answer comes in Chat." });
    expect(parentWrites).toHaveBeenCalledWith(
      expect.objectContaining({ parentUserId: "p1", studentUserId: LINKED, body: "A refund?" })
    );
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("says so when no tutor can answer, and when it is too many at once", async () => {
    const send = (to: "tutor" | "support") =>
      actions.sendMessageAction({ studentId: LINKED, to, kind: "message", body: "Hi" });
    parentWrites.mockResolvedValueOnce("no_tutor");
    expect(await send("tutor")).toMatchObject({
      ok: false,
      text: expect.stringContaining("Karman support"),
    });
    sentLately.mockResolvedValueOnce(Array(10).fill(new Date().toISOString()));
    expect((await send("support")).ok).toBe(false);
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("refuses an empty message and a request with no session", async () => {
    expect(
      (
        await actions.sendMessageAction({
          studentId: LINKED,
          to: "support",
          kind: "message",
          body: " ",
        })
      ).ok
    ).toBe(false);
    expect(
      (
        await actions.sendMessageAction({
          studentId: LINKED,
          to: "support",
          kind: "miss_class",
          body: "Later",
        })
      ).ok
    ).toBe(false);
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("refuses a session that is not coming up for this student", async () => {
    const r = await actions.sendMessageAction({
      studentId: LINKED,
      to: "support",
      kind: "miss_class",
      sessionId: OTHER,
      body: "Later",
    });
    expect(r).toEqual({ ok: false, text: "That session isn't coming up anymore. Pick another." });
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("no longer takes a request to book or move: a parent does both in the calendar", async () => {
    for (const kind of ["book_session", "move_session"])
      expect(
        (
          await actions.sendMessageAction({
            studentId: LINKED,
            to: "support",
            kind,
            sessionId: OTHER,
            body: "Mon",
          })
        ).ok
      ).toBe(false);
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("sends for the parent's own student", async () => {
    const r = await actions.sendMessageAction({
      studentId: LINKED,
      to: "support",
      kind: "message",
      body: "Hi",
    });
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

  const withCustomer = () =>
    from.mockImplementation((table: string) => {
      const data = table === "subscriptions" ? [{ stripe_customer_id: "cus_1" }] : [];
      const q: Record<string, unknown> = { order: async () => ({ data }) };
      for (const step of ["select", "eq", "in"]) q[step] = () => q;
      return q;
    });

  it("refuses a linked parent who did not pay, and opens nothing", async () => {
    withCustomer();
    isPayer.mockResolvedValue(false);
    const r = await actions.openBillingAction(LINKED);
    expect(r.ok).toBe(false);
    expect(isPayer).toHaveBeenCalledWith("cus_1", ctx.viewer);
    expect(customerPortalUrl).not.toHaveBeenCalled();
  });

  it("opens billing for the parent who paid", async () => {
    withCustomer();
    isPayer.mockResolvedValue(true);
    customerPortalUrl.mockResolvedValue("https://billing.stripe.test/x");
    const r = await actions.openBillingAction(LINKED);
    expect(r).toEqual({ ok: true, text: "Opening Stripe", url: "https://billing.stripe.test/x" });
  });
});

describe("openBillingAction for a Cohort seat (the plan has no subscription row)", () => {
  /** No subscription; the student's seat was reserved by `buyer`. */
  const seatOnly = (buyer: string) =>
    from.mockImplementation((table: string) => {
      const rows =
        table === "seat_reservations"
          ? [{ stripe_customer_id: "cus_seat", details: { buyer } }]
          : [];
      const q: Record<string, unknown> = {
        then: (done: (r: { data: unknown[] }) => unknown) => done({ data: rows }),
      };
      for (const step of ["select", "eq", "in", "order", "limit"]) q[step] = () => q;
      return q;
    });

  it("opens billing for the parent who reserved the seat, after the student connected", async () => {
    seatOnly("c1");
    customerPortalUrl.mockResolvedValue("https://billing.stripe.test/seat");
    const r = await actions.openBillingAction(LINKED);
    expect(r).toEqual({
      ok: true,
      text: "Opening Stripe",
      url: "https://billing.stripe.test/seat",
    });
    // Stripe's return lands back on Account (sweep, 2026-12-09)
    // Stripe's own cancel stays on for the paying parent (review of PR 406, 2026-12-17)
    expect(customerPortalUrl).toHaveBeenCalledWith(
      "cus_seat",
      `/dashboard/parent?child=${LINKED}&page=account`,
      { cancel: true }
    );
  });

  it("refuses a connected parent who did not reserve it", async () => {
    seatOnly("someone-else");
    expect((await actions.openBillingAction(LINKED)).ok).toBe(false);
    expect(customerPortalUrl).not.toHaveBeenCalled();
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
    // 8 letters and numbers that are in no code: not told that they are not 8 letters and numbers
    expect(await actions.linkWithCodeAction("ABCD1234")).toMatchObject({
      ok: false,
      text: expect.stringContaining("didn't work"),
    });
    expect(claimWithCode).not.toHaveBeenCalled();
  });

  it("calls eight characters that are no code a wrong code, not a short one", async () => {
    expect((await actions.linkWithCodeAction("O0O0-O0O0")).text).toMatch(/didn't work/);
    expect((await actions.linkWithCodeAction("K7Q2")).text).toMatch(/8 letters and numbers/);
  });

  it("passes the limit's answer on", async () => {
    claimWithCode.mockResolvedValueOnce({ outcome: "limit" });
    const r = await actions.linkWithCodeAction("K7Q2-MP4X");
    expect(claimWithCode).toHaveBeenCalledWith("K7Q2MP4X", "p1");
    expect(r.ok).toBe(false);
  });
});

describe("settings", () => {
  it("refuses a daily email time not on the list", async () => {
    expect((await actions.saveDailyEmailAction({ time: "03:00" })).ok).toBe(false);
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

describe("an admin viewing as a parent (review S5)", () => {
  beforeEach(() => {
    ctx.isAdmin = false;
    ctx.viewingAs = true;
  });

  it("refuses to send a message in the parent's name", async () => {
    const r = await actions.sendMessageAction({
      studentId: LINKED,
      to: "support",
      kind: "message",
      body: "Hi",
    });
    expect(r).toEqual({ ok: false, text: VIEWING_AS });
    expect(postFamilyMessage).not.toHaveBeenCalled();
  });

  it("refuses to open the parent's billing", async () => {
    expect(await actions.openBillingAction(LINKED)).toEqual({ ok: false, text: VIEWING_AS });
    expect(from).not.toHaveBeenCalled();
  });

  it("refuses to disconnect a student or cancel a link", async () => {
    expect(await invites.disconnectStudentAction(LINKED)).toEqual({ ok: false, text: VIEWING_AS });
    expect(await invites.cancelStudentInviteAction(OTHER)).toEqual({ ok: false, text: VIEWING_AS });
    expect(disconnectParentStudent).not.toHaveBeenCalled();
    expect(cancelStudentInvite).not.toHaveBeenCalled();
  });

  it("refuses to type a code or change the parent's settings", async () => {
    expect((await actions.linkWithCodeAction("ABCD2345")).ok).toBe(false);
    expect(await actions.saveDailyEmailAction({ time: "19:30" })).toEqual({
      ok: false,
      text: VIEWING_AS,
    });
    expect(await actions.saveAlertsAction({ lateHomework: false, missedSession: false })).toEqual({
      ok: false,
      text: VIEWING_AS,
    });
    expect(claimWithCode).not.toHaveBeenCalled();
    expect(saveDailyEmailChoice).not.toHaveBeenCalled();
    expect(saveAlertPrefs).not.toHaveBeenCalled();
  });

  it("refuses to make a link for a student", async () => {
    const { safeAuth } = await import("@/lib/auth/dev-auth");
    const admin = await import("@/lib/supabase/queries/admin");
    vi.mocked(safeAuth).mockResolvedValueOnce({ userId: "admin-1" } as never);
    vi.mocked(admin.resolveEffectiveClerkId).mockResolvedValueOnce({
      clerkId: "c1",
      isImpersonating: true,
    } as never);
    expect(await invites.makeStudentInviteAction("Maya")).toEqual({ ok: false, error: VIEWING_AS });
    expect(admin.resolveEffectiveRole).not.toHaveBeenCalled();
  });
});

describe("the team's assistant after a parent message (review: no daily cap)", () => {
  const send = async (sentToday: number) => {
    assistant.on = true;
    parentMessagesToday.mockResolvedValueOnce(sentToday);
    expect(
      (
        await actions.sendMessageAction({
          studentId: LINKED,
          to: "support",
          kind: "message",
          body: "Hi",
        })
      ).ok
    ).toBe(true);
    const later = after.mock.calls.at(-1)?.[0] as () => Promise<void>;
    await later();
  };

  it("reads the thread while the parent is under the day's cap", async () => {
    await send(3);
    expect(readFamily).toHaveBeenCalledTimes(1);
  });

  it("stops reading once the parent passes the cap", async () => {
    const { ASSISTANT_READS_PER_DAY } = await import("@/lib/parent/messages-model");
    await send(ASSISTANT_READS_PER_DAY + 1);
    expect(readFamily).not.toHaveBeenCalled();
  });
});

describe("openSeatBillingAction (review S7: the payer keeps billing before the student connects)", () => {
  const SEAT = "00000000-0000-4000-8000-0000000000cc";
  const seatRow = (row: unknown) =>
    from.mockReturnValue({
      select: () => ({
        eq: () => ({ in: () => ({ maybeSingle: async () => ({ data: row }) }) }),
      }),
    });

  it("opens billing for the account that paid, with no student connected", async () => {
    seatRow({ stripe_customer_id: "cus_seat", details: { buyer: "c1" } });
    customerPortalUrl.mockResolvedValue("https://stripe.test/portal");
    const r = await actions.openSeatBillingAction(SEAT);
    expect(r).toEqual({ ok: true, text: "Opening Stripe", url: "https://stripe.test/portal" });
    expect(customerPortalUrl).toHaveBeenCalledWith("cus_seat", "/dashboard/parent", {
      cancel: true,
    });
  });

  it("refuses a parent on the seat who did not pay, a seat that is not there, and a bad id", async () => {
    seatRow({ stripe_customer_id: "cus_seat", details: { buyer: "someone-else" } });
    expect((await actions.openSeatBillingAction(SEAT)).ok).toBe(false);
    seatRow(null);
    expect((await actions.openSeatBillingAction(SEAT)).ok).toBe(false);
    from.mockClear();
    expect((await actions.openSeatBillingAction("not-an-id")).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
    expect(customerPortalUrl).not.toHaveBeenCalled();
  });

  it("refuses an admin viewing as the parent", async () => {
    ctx.viewingAs = true;
    expect(await actions.openSeatBillingAction(SEAT)).toEqual({ ok: false, text: VIEWING_AS });
    expect(from).not.toHaveBeenCalled();
  });
});
