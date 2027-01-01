// A status's email that did not reach one parent: it alone is sent again, in the words that went out, and once.
// In-memory database, made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send } },
}));
vi.mock("./links", () => ({ sendFromLinkedMail: vi.fn() }));
import { sendFromLinkedMail } from "./links";
import { mailEveryone, mailMissed, missedEmails } from "./status-mail";

const caller = { userId: "tutor", name: "Dana Reyes", email: "dana@example.com" } as never;
const parents = [
  { id: "p1", email: "rachel@example.com" },
  { id: "p2", email: "Sam@example.com" },
];
let tables: Record<string, Record<string, unknown>[]>;
const db = () => memorySupabase(tables).client as never;
const again = (email = "sam@example.com") => mailMissed(db(), caller, "b1", parents, email);

beforeEach(() => {
  send.mockReset().mockResolvedValue({ data: { id: "m2" }, error: null });
  tables = {
    bookings: [
      {
        id: "b1",
        status_draft: { student_performance_progress: "What went out." },
        status_pending: { subject: "Maya Status (12/30)" },
      },
    ],
    status_email_log: [
      {
        id: "l1",
        booking_id: "b1",
        status: "missed",
        sent_at: "2026-12-30T20:00:00Z",
        recipient_emails: ["sam@example.com"],
        channels_used: ["email"],
      },
      {
        id: "l2",
        booking_id: "b1",
        status: "sent",
        recipient_emails: ["rachel@example.com"],
        channels_used: ["portal", "email"],
      },
      {
        id: "l3",
        booking_id: "b2",
        status: "missed",
        sent_at: "2026-12-30T20:00:00Z",
        recipient_emails: ["rachel@example.com"],
        channels_used: ["email"],
      },
    ],
  };
});

it("goes to that parent only, in the words that went out, and never a second time", async () => {
  expect(await missedEmails(db(), "b1", parents)).toEqual(["Sam@example.com"]);
  expect(await Promise.all([again(), again()])).toContainEqual({ ok: true });
  expect((await again()).ok).toBe(false);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0]).toMatchObject({
    to: ["Sam@example.com"],
    subject: "Maya Status (12/30)",
    text: "What went out.",
  });
  expect(await missedEmails(db(), "b1", parents)).toEqual([]);
});

it("is refused for a parent who has it, for a stranger, and for one no longer connected", async () => {
  for (const email of ["rachel@example.com", "else@example.com"])
    expect((await again(email)).ok).toBe(false);
  expect((await mailMissed(db(), caller, "b1", parents.slice(0, 1), "sam@example.com")).ok).toBe(
    false
  );
  expect(send).not.toHaveBeenCalled();
});

it("waits again when it fails again", async () => {
  send.mockResolvedValueOnce({
    data: null,
    error: { name: "rate_limit_exceeded", message: "rate limited" },
  });
  expect((await again()).ok).toBe(false);
  expect(tables.status_email_log[0]).toMatchObject({
    status: "missed",
    error_message: "rate limited",
  });
  expect((await again()).ok).toBe(true);
});

it("is offered again when a send was cut off, after a while", async () => {
  const row = tables.status_email_log[0];
  Object.assign(row, { status: "again", sent_at: new Date().toISOString() });
  expect(await missedEmails(db(), "b1", parents)).toEqual([]);
  row.sent_at = new Date(Date.now() - 10 * 60_000).toISOString();
  expect(await missedEmails(db(), "b1", parents)).toEqual(["Sam@example.com"]);
  const both = await Promise.all([again(), again()]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(send).toHaveBeenCalledTimes(1);
});

it("follows the parent to a corrected address, and has the words when the portal copy did not save", async () => {
  tables.status_email_log[0].channels_used = ["email", "p2"];
  Object.assign(tables.bookings[0], {
    status_draft: null,
    status_pending: { subject: "Maya Status (12/30)", text: "What was written." },
  });
  const now = [parents[0], { id: "p2", email: "new@example.com" }];
  expect(await missedEmails(db(), "b1", now)).toEqual(["new@example.com"]);
  expect((await mailMissed(db(), caller, "b1", now, "new@example.com")).ok).toBe(true);
  expect(send.mock.calls[0][0]).toMatchObject({
    to: ["new@example.com"],
    text: "What was written.",
  });
  expect(tables.status_email_log[0].recipient_emails).toEqual(["new@example.com"]);
});

it("does not take a failed read for none", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const failed = { data: null, error: { message: "down" } };
  const q = { select: () => q, eq: () => q, in: async () => failed };
  const down = { from: () => q } as never;
  expect(await missedEmails(down, "b1", parents)).toBeNull();
  expect((await mailMissed(down, caller, "b1", parents, "sam@example.com")).ok).toBe(false);
  expect(send).not.toHaveBeenCalled();
});

describe("after a press whose answer was lost", () => {
  const no = (name: string) => ({ data: null, error: { name, message: name } });
  const about = { bookingId: "b9", tutorId: "tutor", studentId: "s" };
  const press = (text: string, way: "email" | "linked" = "email") =>
    mailEveryone(db(), caller, about, parents.slice(0, 1), { subject: "S", text }, [way]);
  const lose = async (text: string, ago = 0) => {
    send.mockResolvedValue(no("application_error"));
    expect((await press(text)).none?.unsure).toBe(true);
    const at = new Date(Date.now() - ago).toISOString();
    Object.assign(tables.status_email_log.at(-1)!, { sent_at: at });
  };
  beforeEach(() => {
    vi.mocked(sendFromLinkedMail).mockReset().mockResolvedValue(true);
    tables.tutor_settings = [{ tutor_user_id: "tutor", mail_provider: "google" }];
  });

  it("goes from Karman again for a day, and then the way the tutor asks", async () => {
    await lose("One", 23 * 3_600_000);
    send.mockResolvedValue(no("validation_error"));
    expect((await press("One", "linked")).none).toEqual({
      error: expect.stringMatching(/^This press didn't go out\. We couldn't tell/),
      unsure: false,
    });
    expect(sendFromLinkedMail).not.toHaveBeenCalled();
    tables.status_email_log.at(-2)!.sent_at = new Date(Date.now() - 25 * 3_600_000).toISOString();
    expect((await press("One")).none).toMatchObject({ unsure: false });
    expect((await press("One", "linked")).mailed).toEqual(["linked"]);
  });
});
