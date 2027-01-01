// The email that a student may be in danger, when the email provider refuses it: it waits and is tried again.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown,
  send: vi.fn(async (_: unknown, _mail: { text?: string; html?: string; to: string }) => ({})),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/integrations/resend/client", () => ({ resend: {}, FROM: "x@example.invalid" }));
vi.mock("@/lib/integrations/resend/send-checked-email", () => ({ sendCheckedEmail: h.send }));

import { sendWaiting } from "@/lib/mail/waiting";
import { alertUrgent } from "./alert";

it("is not lost when the provider refuses it", async () => {
  vi.stubEnv("MODERATION_ALERT_EMAIL", "team@example.invalid");
  vi.stubEnv("RESEND_API_KEY", "made-up");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const tables: Record<string, Record<string, unknown>[]> = { failed_emails: [] };
  h.db = memorySupabase(tables).client;
  h.send.mockRejectedValueOnce(new Error("rate_limit_exceeded"));
  await alertUrgent("one", ["Look at this student now."]);
  expect(tables.failed_emails).toHaveLength(1);

  // the job that tries them again
  h.send.mockClear();
  const [row] = tables.failed_emails;
  expect(await sendWaiting(row as never)).toBe("sent");
  const mail = h.send.mock.calls[0][1];
  expect(mail.to).toBe("team@example.invalid");
  expect(mail.text).toContain("Look at this student now.");
});
