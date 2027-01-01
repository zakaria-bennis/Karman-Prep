// A day's emails on the free plan: the ones that can wait leave room for the ones that cannot, and none is lost.
import { beforeEach, expect, it, vi } from "vitest";
import type { Mail } from "./mail";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => memorySupabase(t.tables).client };
});
vi.mock("./send", () => ({ sendMail: t.send }));

const NOON = new Date("2027-01-04T12:00:00Z");
const mail: Mail = { subject: "S", peek: "P", title: "T", body: ["B"] };
const email = (id: string, n = 1) => ({
  id,
  key: `${id}:${n}`,
  userId: null,
  to: "maya@example.com",
  mail,
});
/** As a server that has just started, with the log as it is. */
async function server() {
  vi.resetModules();
  const [allowance, again, queue] = await Promise.all([
    import("./allowance"),
    import("./again"),
    import("@/lib/integrations/resend/email-queue"),
  ]);
  return { ...allowance, ...again, ...queue };
}
const used = (n: number) => ({ "x-resend-daily-quota": String(n) });

beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date"] });
  t.tables = { mail_log: [], failed_emails: [] };
  t.send.mockReset().mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("holds an email that can wait for tomorrow once most of the day is used, on every server", async () => {
  await (await server()).noteUsed(used(70));
  const s = await server();
  expect(await s.sendOnce(email("student/homework"))).toBe(false);
  expect(t.send).not.toHaveBeenCalled();
  expect(t.tables.failed_emails[0]).toMatchObject({
    next_attempt_at: "2027-01-05T00:15:00.000Z",
    attempts: 1,
  });
  // sessions and payments go the same day
  expect(await s.sendOnce(email("tutor/tutor-canceled"))).toBe(true);
  expect(await s.sendOnce(email("parent/card-failed"))).toBe(true);

  vi.setSystemTime("2027-01-05T00:16:00Z");
  const next = await server();
  const [row] = await next.listPendingFailedEmails();
  expect(await next.sendAgain(row.payload, row.created_at)).toBe(true);
});

it("holds nothing back with room left, or on a paid plan, which sends no count", async () => {
  const s = await server();
  await s.noteUsed(used(69));
  await s.noteUsed({});
  await s.noteUsed(null);
  expect(await s.sendOnce(email("student/homework"))).toBe(true);
});

it("an email refused because the day is used up keeps its tries, and goes first the next day", async () => {
  t.send.mockRejectedValue(
    new Error("Email provider rejected send", { cause: { name: "daily_quota_exceeded" } })
  );
  const s = await server();
  await s.sendOnce(email("parent/card-failed"));
  expect(t.tables.failed_emails[0]).toMatchObject({ next_attempt_at: "2027-01-05T00:02:00.000Z" });
  const again = { id: t.tables.failed_emails[0].id as string, priorAttempts: 4 };
  await s.recordFailedEmailRetryOutcome({
    ...again,
    error: new Error("no", { cause: { name: "daily_quota_exceeded" } }),
  });
  expect(t.tables.failed_emails[0].given_up_at ?? null).toBeNull();
  // any other refusal still counts
  await s.recordFailedEmailRetryOutcome({ ...again, error: new Error("no") });
  expect(t.tables.failed_emails[0].given_up_at).toBeTruthy();
});
