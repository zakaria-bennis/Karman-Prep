// A status's email that did not reach one parent: it alone is sent again, in the words that went out, and once.
// In-memory database, made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send } },
}));
vi.mock("./links", () => ({ sendFromLinkedMail: vi.fn() }));
import { mailMissed, missedEmails } from "./status-mail";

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
  send.mockResolvedValueOnce({ data: null, error: { message: "rate limited" } });
  expect((await again()).ok).toBe(false);
  expect(tables.status_email_log[0]).toMatchObject({
    status: "missed",
    error_message: "rate limited",
  });
  expect((await again()).ok).toBe(true);
});
