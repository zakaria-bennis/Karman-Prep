// The status's send paths: always the parent portal (its notes and the daily email's tutor note)
// and the session's record; Messages when chosen; Karman's email with the tutor as reply-to; and
// never twice.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  inserts: [] as { table: string; row: unknown }[],
  updates: [] as { table: string; row: unknown }[],
  sent: false,
  session: "sess-1" as string | null,
  cohort: null as string | null,
  tier: "private",
  /** What the pay of its record answers: a row when it had none. */
  unpaid: true,
  claim: true,
  lock: true,
  /** Another page's press claimed it, and went out. */
  taken: false,
  deletes: [] as string[],
  guards: [] as unknown[][],
  eqs: [] as unknown[][],
  status: "completed",
  /** The parents can't be read. */
  down: false,
  parents: [{ parent: { id: "p1", email: "parent@example.com", time_zone: "America/New_York" } }],
}));
let read = 0;
// the send's claim: the booking marked sent where it was not yet
const isLock = (row: unknown) => JSON.stringify(row) === JSON.stringify({ recap_email_sent: true });
const isHandedBack = (row: unknown) => JSON.stringify(row) === '{"recap_email_sent":false}';
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const self = () => chain;
      for (const k of ["select", "neq", "gt", "lt", "gte", "order", "limit", "or", "not"])
        chain[k] = vi.fn(self);
      chain.eq = vi.fn((...a: unknown[]) => (db.eqs.push([table, ...a]), chain));
      chain.is = vi.fn((...a: unknown[]) => (db.guards.push([table, ...a]), chain));
      chain.delete = () => (db.deletes.push(table), chain);
      chain.maybeSingle = async () => ({
        data:
          table === "bookings"
            ? {
                recap_email_sent: db.sent || (db.taken && read++ > 0),
                recap_sent_at: db.taken || db.sent ? "2026-11-28T01:05:00Z" : null,
                session_id: db.session,
                status: db.status,
                cohort_id: db.cohort,
                plan_tier: db.tier,
              }
            : table === "users"
              ? { hourly_rate: 50 }
              : null,
        error: null,
      });
      chain.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          data:
            table === "parent_student_links"
              ? db.parents
              : table === "bookings" && isLock(chain.row)
                ? db.lock
                  ? [{ id: "b1" }]
                  : []
                : table === "sessions" && db.unpaid
                  ? [{ id: "sess-1" }]
                  : table === "bookings" && chain.row && !isHandedBack(chain.row) && db.claim
                    ? [{ id: "b1" }]
                    : [],
          error: table === "parent_student_links" && db.down ? { message: "down" } : null,
        }).then(ok);
      chain.insert = (row: unknown) => {
        db.inserts.push({ table, row });
        return Promise.resolve({ error: null });
      };
      chain.update = (row: unknown) => {
        db.updates.push({ table, row });
        chain.row = row;
        return chain;
      };
      return chain;
    },
  }),
}));
const mail = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: mail.send } },
}));
/** What Zoom's record says of the session (lib/attendance). */
const zoom = vi.hoisted(() => ({ outcome: undefined as string | undefined }));
vi.mock("@/lib/attendance/read", () => ({
  outcomesOf: async () => new Map(zoom.outcome ? [["b1", zoom.outcome]] : []),
}));
const holdUnheld = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/tutor-pay/hold", () => ({ holdUnheld }));
vi.mock("./links", () => ({ linkReady: () => false, sendFromLinkedMail: vi.fn() }));
vi.mock("./student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: vi.fn() }));

import { keepEdits, sendMissed, sendStatus } from "./status-server";

const caller = {
  clerkId: "t",
  userId: "tutor-1",
  role: "tutor" as const,
  kind: "staff" as const,
  first: "Dana",
  name: "Dana Reyes",
  email: "dana@example.com",
  readOnly: false,
  zone: "America/Chicago",
};
const booking = {
  studentId: "student-1",
  start: "2026-11-28T00:00:00Z",
  end: "2026-11-28T01:00:00Z",
  minutes: 60,
};
const status = {
  subject: "Maya Status (11/27)",
  text: "Session Duration\n\n...\n\nBuilding consistency in Probability remains the priority going forward.",
};
const tables = () => db.inserts.map((i) => i.table);

beforeEach(() => {
  db.inserts = [];
  db.updates = [];
  db.sent = false;
  db.session = "sess-1";
  db.claim = true;
  db.lock = true;
  db.taken = false;
  read = 0;
  db.deletes = [];
  db.guards = [];
  db.eqs = [];
  db.cohort = null;
  db.tier = "private";
  db.unpaid = true;
  db.status = "completed";
  db.down = false;
  zoom.outcome = undefined;
  holdUnheld.mockClear();
  mail.send.mockReset().mockResolvedValue({ data: { id: "msg-1" }, error: null });
});

describe("sendStatus", () => {
  it.each([
    ["by its class", "c1", "private"],
    // a class put on each student's calendar as their own booking names no class
    ["by its kind", null, "small_group"],
    ["by its kind, a large one", null, "group"],
  ])("refuses a class before anything goes out: %s", async (_, cohort, tier) => {
    Object.assign(db, { cohort, tier });
    const r = await sendStatus(caller, "b1", booking, status, ["email"]);
    expect(r).toEqual({ ok: false, error: "A class has no status." });
    expect(db.updates).toEqual([]);
    expect(db.inserts).toEqual([]);
  });

  it("makes the pay of a session that has none, and leaves a record that is there as it is", async () => {
    await sendStatus(caller, "b1", booking, status, ["portal"]);
    expect(db.eqs).toContainEqual(["sessions", "payout_status", "not_eligible"]);
    expect(db.guards).toContainEqual(["sessions", "cohort_id", null]);
    db.updates = [];
    db.unpaid = false;
    expect(await sendStatus(caller, "b1", booking, status, ["portal"])).toMatchObject({ ok: true });
    // its status is kept all the same, and its pay is not said again
    const last = db.updates.filter((u) => u.table === "sessions").at(-1)!.row;
    expect(last).toMatchObject({ recap_email_sent: true });
    for (const k of ["payout_status", "payout_amount", "tutor_hours"])
      expect(last).not.toHaveProperty(k);
  });

  it("always reaches the parent portal and the session's record", async () => {
    const r = await sendStatus(caller, "b1", booking, status, ["portal"]);
    expect(r).toEqual({ ok: true, sent: ["portal"] });
    expect(tables()).toEqual(
      expect.arrayContaining(["parent_session_notes", "tutor_notes", "status_email_log"])
    );
    expect(tables()).not.toContain("tutor_parent_messages");
    expect(mail.send).not.toHaveBeenCalled();
    const recap = db.updates.filter((u) => u.table === "bookings").at(-1)!.row as Record<
      string,
      unknown
    >;
    expect(recap.recap_email_sent).toBe(true);
    expect((recap.status_draft as Record<string, string>).subjects_to_cover_next_session).toBe(
      "Probability"
    );
  });

  it("posts in the tutor's chat with each parent when chat is chosen", async () => {
    const r = await sendStatus(caller, "b1", booking, status, ["portal", "chat"]);
    expect(r).toEqual({ ok: true, sent: ["portal", "chat"] });
    const chat = db.inserts.find((i) => i.table === "tutor_parent_messages")!.row as Record<
      string,
      unknown
    >[];
    expect(chat[0]).toMatchObject({
      parent_user_id: "p1",
      tutor_user_id: caller.userId,
      author_role: "tutor",
      kind: "status",
      session_ref: "b1",
    });
    expect(String(chat[0].body)).toMatch(/^Maya Status \(11\/27\)\n\nSession Duration/);
  });

  it("emails from Karman with the tutor's address to reply to", async () => {
    const r = await sendStatus(caller, "b1", booking, status, ["portal", "email"]);
    expect(r).toEqual({ ok: true, sent: ["portal", "email"] });
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["parent@example.com"],
        subject: status.subject,
        text: status.text,
        replyTo: "dana@example.com",
      }),
      { idempotencyKey: expect.stringMatching(/^status\/b1\/[0-9a-f]{32}$/) }
    );
  });

  it("refuses a cancelled or no-show session, which would make it payable", async () => {
    for (const gone of ["cancelled", "no_show"]) {
      db.status = gone;
      expect(await sendStatus(caller, "b1", booking, status, ["portal"])).toEqual({
        ok: false,
        error: "This session wasn't held, so it has no status.",
        over: "off",
      });
    }
    expect(db.inserts).toHaveLength(0);
    expect(db.updates).toHaveLength(0);
  });

  it("refuses one the tutor never came to, and looks at the session again once its pay is made", async () => {
    db.status = "scheduled";
    zoom.outcome = "tutor_absent";
    expect((await sendStatus(caller, "b1", booking, status, ["portal"])).ok).toBe(false);
    expect(db.updates).toHaveLength(0);
    zoom.outcome = "unclear";
    expect((await sendStatus(caller, "b1", booking, status, ["portal"])).ok).toBe(true);
    expect(holdUnheld).toHaveBeenCalledWith(expect.anything(), "b1", "sess-1");
  });

  it("makes the pay record a newly booked Private session lacks, then sends", async () => {
    db.session = null;
    expect((await sendStatus(caller, "b1", booking, status, ["portal"])).ok).toBe(true);
    const made = db.inserts.find((i) => i.table === "sessions")!.row as Record<string, unknown>;
    expect(made).toMatchObject({ scheduled_start: booking.start, status: "completed" });
    expect(db.updates.map((u) => u.row)).toContainEqual({ session_id: made.id });
    expect(db.guards).toContainEqual(["bookings", "session_id", null]);
    const pay = db.updates.find((u) => u.table === "sessions")!.row as Record<string, unknown>;
    expect(pay).toMatchObject({ payout_status: "pending", recap_email_sent: true });
  });

  it("leaves one pay record when two sends race: the second removes its own and stops", async () => {
    db.session = null;
    db.claim = false; // another send attached its pay record first
    expect(await sendStatus(caller, "b1", booking, status, ["portal", "chat"])).toEqual({
      ok: false,
      error: "This session's status already went out.",
    });
    // the guard is sent: the booking takes a pay record only where it has none
    expect(db.guards).toContainEqual(["bookings", "session_id", null]);
    expect(db.deletes).toEqual(["sessions"]);
    expect(db.inserts.map((i) => i.table)).toEqual(["sessions"]);
    // and hands its claim back
    expect(db.updates.at(-1)).toEqual({ table: "bookings", row: { recap_email_sent: false } });
  });

  it("marks the session's pay record pending once the status goes out", async () => {
    await sendStatus(caller, "b1", booking, status, ["portal"]);
    const pay = db.updates.find((u) => u.table === "sessions")!.row as Record<string, unknown>;
    expect(pay).toMatchObject({ payout_status: "pending", recap_email_sent: true });
  });

  it("never sends a session's status twice", async () => {
    db.sent = true;
    expect(await sendStatus(caller, "b1", booking, status, ["portal", "email"])).toEqual({
      ok: false,
      error: "This session's status already went out.",
      over: "sent",
    });
    expect(db.inserts).toHaveLength(0);
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("sends nothing when a second press or tab loses the claim", async () => {
    db.taken = true;
    db.lock = false; // the first press claimed the send between our read and our claim
    expect(await sendStatus(caller, "b1", booking, status, ["portal", "chat", "email"])).toEqual({
      ok: false,
      error: "This session's status already went out.",
      over: "sent",
    });
    expect(db.inserts).toHaveLength(0);
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("claims nothing and tells nobody when the parents can't be read", async () => {
    db.down = true;
    const r = await sendStatus(caller, "b1", booking, status, ["portal", "chat", "email"]);
    expect(r).toEqual({ ok: false, error: "That didn't send. Try again." });
    expect([db.updates, db.inserts]).toEqual([[], []]);
    expect((await sendMissed(caller, "b1", "student-1", "parent@example.com")).ok).toBe(false);
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("sends nothing and hands the claim back when the email fails", async () => {
    mail.send.mockResolvedValue({
      data: null,
      error: { name: "rate_limit_exceeded", message: "rate limited" },
    });
    const r = await sendStatus(caller, "b1", booking, status, ["portal", "chat", "email"]);
    expect(r).toEqual({
      ok: false,
      error:
        "The email to the parents didn't go out, so nothing was sent. Press Send to try again.",
    });
    expect(tables()).toEqual(["status_email_log"]);
    expect(db.inserts[0].row).toMatchObject({ status: "failed", error_message: "rate limited" });
    expect(db.updates.at(-1)).toEqual({ table: "bookings", row: { recap_email_sent: false } });
  });

  it("emails each parent on their own, and keeps the send when one of them fails", async () => {
    const parent = db.parents[0].parent;
    db.parents = ["parent@example.com", "sam@example.com"].map((email, i) => ({
      parent: { ...parent, id: `p${i + 1}`, email },
    }));
    mail.send.mockResolvedValueOnce({ data: { id: "msg-1" }, error: null });
    mail.send.mockResolvedValueOnce({
      data: null,
      error: { name: "rate_limit_exceeded", message: "rate limited" },
    });
    expect(await sendStatus(caller, "b1", booking, status, ["portal", "email"])).toEqual({
      ok: true,
      sent: ["portal", "email"],
      missed: ["sam@example.com"],
    });
    expect(mail.send.mock.calls.map(([m]) => m.to)).toEqual([
      ["parent@example.com"],
      ["sam@example.com"],
    ]);
    const [missed, went] = db.inserts.filter((i) => i.table === "status_email_log");
    expect(missed.row).toMatchObject([
      {
        recipient_emails: ["sam@example.com"],
        status: "missed",
        channels_used: ["email", "p2"],
      },
    ]);
    expect(went.row).toMatchObject({
      recipient_emails: ["parent@example.com"],
      resend_message_id: "msg-1",
    });
    db.parents = db.parents.slice(0, 1);
  });

  it("sends one copy to two parent accounts with one address", async () => {
    const parent = db.parents[0].parent;
    db.parents = ["parent@example.com", "Parent@Example.com"].map((email, i) => ({
      parent: { ...parent, id: `p${i + 1}`, email },
    }));
    expect((await sendStatus(caller, "b1", booking, status, ["portal", "email"])).ok).toBe(true);
    expect(mail.send).toHaveBeenCalledTimes(1);
    db.parents = db.parents.slice(0, 1);
  });

  it("says it can't tell when the answer is lost twice, and hands the claim back", async () => {
    mail.send.mockRejectedValue(new Error("network down"));
    const r = await sendStatus(caller, "b1", booking, status, ["portal", "email"]);
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/couldn't tell/) });
    expect(mail.send).toHaveBeenCalledTimes(2);
    expect(tables()).not.toContain("parent_session_notes");
    expect(db.updates.at(-1)).toEqual({ table: "bookings", row: { recap_email_sent: false } });
  });
});

describe("keepEdits", () => {
  it("keeps the tutor's words on a status not yet sent, marked as theirs", async () => {
    expect(await keepEdits("b1", { subject: "Maya Status (11/27)", text: "Edited." })).toBe(true);
    const row = db.updates.at(-1)!.row as { status_pending: Record<string, unknown> };
    expect(row.status_pending).toMatchObject({ text: "Edited.", by: "tutor" });
  });

  it("keeps nothing once the status has gone out", async () => {
    db.sent = true;
    expect(await keepEdits("b1", { subject: "S", text: "T" })).toBe(false);
    expect(db.updates).toHaveLength(0);
  });
});
