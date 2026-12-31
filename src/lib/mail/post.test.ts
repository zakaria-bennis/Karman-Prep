import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  ops: [] as FakeOp[],
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  send: vi.fn(async (..._: unknown[]) => true),
  queue: vi.fn(async (..._: unknown[]) => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const f = fakeSupabase((op) => t.answer(op));
  t.ops = f.ops;
  return { untypedAdmin: () => f.client };
});
vi.mock("./send", () => ({ sendMail: t.send }));
vi.mock("@/lib/integrations/resend/email-queue", () => ({ enqueueFailedEmail: t.queue }));

import { sendAgain } from "./again";
import type { Mail } from "./mail";
import { mailsOn, post, postNow } from "./post";
import { READERS, inTurn, isMailTick, runMails } from "./runs/run";
import { SAMPLES } from "./samples";
import { MAIL_IDS, type MailId } from "./switches";

const mail: Mail = { subject: "S", peek: "P", title: "T", body: ["B"] };
const one = {
  id: "student/week" as MailId,
  about: "sunday:1",
  userId: "u1",
  to: "a@example.com",
  mail,
};
const NOW = new Date("2026-12-23T12:00:00Z");
const on = (rows: Record<string, string>) => (op: FakeOp) =>
  op.table === "mail_switches"
    ? { data: Object.entries(rows).map(([m, changed_at]) => ({ mail: m, changed_at })) }
    : {};

beforeEach(() => {
  t.ops.length = 0;
  t.answer = () => ({});
  t.send.mockReset().mockResolvedValue(true);
  t.queue.mockReset().mockResolvedValue(undefined);
  vi.stubEnv("CRON_SECRET", "s");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe("one email", () => {
  it("is claimed before it is sent, and marked sent after", async () => {
    expect(await post(one)).toBe(true);
    const log = t.ops.filter((o) => o.table === "mail_log");
    expect(log[0]).toMatchObject({
      action: "insert",
      payload: { key: "student/week:sunday:1:u1" },
    });
    expect(log[1]).toMatchObject({ action: "update", payload: { status: "sent" } });
  });
  it("never goes twice", async () => {
    t.answer = (op) =>
      op.table === "mail_log" ? { error: { message: "dup", code: "23505" } } : {};
    expect(await post(one)).toBe(false);
    expect(t.send).not.toHaveBeenCalled();
  });
  it("never goes to someone who stopped them, and says how to stop", async () => {
    await post(one);
    expect(t.send.mock.calls[0][2]).toMatchObject({ stop: expect.stringContaining("updates") });
    t.send.mockClear();
    t.answer = (op) => (op.table === "mail_stops" ? { data: { user_id: "u1" } } : {});
    expect(await post(one)).toBe(false);
    // one about their money cannot be stopped
    expect(await post({ ...one, id: "student/card-failed" })).toBe(true);
    expect(t.send.mock.calls[0][2]).toEqual({ stop: undefined });
  });
  it("is marked failed when the provider refuses it, and waits to be tried again", async () => {
    t.send.mockRejectedValue(new Error("no"));
    expect(await post(one)).toBe(false);
    expect(t.ops.at(-1)).toMatchObject({ action: "update", payload: { status: "failed" } });
    expect(t.queue).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: "mail",
        dedupeKey: "mail:student/week:sunday:1:u1",
        payload: expect.objectContaining({ to: one.to, mail }),
      })
    );
    // with nowhere to wait it is an error, as before
    t.queue.mockRejectedValueOnce(new Error("no queue"));
    await expect(post(one)).rejects.toThrow("no");
  });
  it("tried again goes once under its key, and never when it is too late to be true", async () => {
    const wait = { id: "student/sat-eve", key: "k", to: one.to, mail };
    await sendAgain(wait, new Date().toISOString());
    expect(t.send).toHaveBeenCalledWith(one.to, mail, { stop: undefined, once: "k" });
    expect(t.ops.at(-1)).toMatchObject({ table: "mail_log", payload: { status: "sent" } });
    t.send.mockClear();
    const old = new Date(Date.now() - 4 * 3_600_000).toISOString();
    await expect(sendAgain(wait, old)).rejects.toThrow("too late");
    expect(t.send).not.toHaveBeenCalled();
    await sendAgain({ ...wait, id: "student/card-failed" }, old);
    expect(t.send).toHaveBeenCalled();
  });
  it("is held for a reader who turned off that one, and sent to one who turned off another", async () => {
    const stopped = (mails: string[]) => (op: FakeOp) =>
      op.table === "mail_stops" ? { data: { mails } } : {};
    t.answer = stopped(["student/week"]);
    expect(await post(one)).toBe(false);
    t.answer = stopped(["student/exam-done"]);
    expect(await post(one)).toBe(true);
  });
  it("sent at once, waits for its switch and never throws", async () => {
    await postNow(one);
    expect(t.send).not.toHaveBeenCalled();
    t.answer = on({ "student/week": "2026-12-01T00:00:00Z" });
    await postNow(one);
    expect(t.send).toHaveBeenCalledOnce();
    t.answer = () => ({ error: { message: "down" } });
    await expect(postNow(one)).resolves.toBeUndefined();
  });
});

describe("a run", () => {
  it("reads only for the emails that are on, never from before their switch or a day ago", async () => {
    t.answer = on({
      "student/week": "2026-12-01T00:00:00Z",
      "student/homework": "2026-12-23T11:00:00Z",
    });
    const week = vi.fn(async () => [one]);
    const homework = vi.fn(async () => []);
    const off = vi.fn(async () => []);
    const readers = { "student/week": week, "student/homework": homework, "student/skill-up": off };
    expect(await runMails(NOW, readers)).toEqual({ sent: 1, failed: 0 });
    expect(week).toHaveBeenCalledWith(
      expect.objectContaining({ since: "2026-12-22T12:00:00.000Z" })
    );
    expect(homework).toHaveBeenCalledWith(
      expect.objectContaining({ since: "2026-12-23T11:00:00.000Z" })
    );
    expect(off).not.toHaveBeenCalled();
  });
  it("goes on after one that fails", async () => {
    t.answer = on({
      "student/week": "2026-12-01T00:00:00Z",
      "student/homework": "2026-12-01T00:00:00Z",
    });
    const readers = {
      "student/week": async () => Promise.reject(new Error("read")),
      "student/homework": async () => [{ ...one, about: "x" }],
    };
    expect(await runMails(NOW, readers)).toEqual({ sent: 1, failed: 1 });
  });
  it("begins elsewhere each time, so no email is always the last one", () => {
    const all = Object.keys(READERS);
    const last = new Map(all.map((id) => [id, 0]));
    for (let run = 1; run <= 6 * 24; run += 1) {
      const order = inTurn(all, new Date(NOW.getTime() + run * 600_000));
      expect([...order].sort()).toEqual([...all].sort());
      // a run cut short after a third of the list: each email is still reached within two hours
      for (const id of order.slice(0, Math.ceil(all.length / 3))) {
        expect(run - last.get(id)!).toBeLessThanOrEqual(12);
        last.set(id, run);
      }
    }
    expect(Math.min(...last.values())).toBeGreaterThan(6 * 24 - 12);
  });
  it("works every ten minutes, and sends nothing when the switches cannot be read", async () => {
    expect(isMailTick(new Date("2026-12-23T12:04:00Z"))).toBe(false);
    expect(await runMails(new Date("2026-12-23T12:04:00Z"))).toEqual({ sent: 0, failed: 0 });
    expect(t.ops).toEqual([]);
    t.answer = () => ({ error: { message: "down" } });
    expect(await runMails(NOW)).toEqual({ sent: 0, failed: 0 });
  });
});

describe("the list of switches", () => {
  /** Sent the moment a payment or a role changes, not by a run. */
  const AT_ONCE = [
    "parent/account-deleted",
    "tutor/account-deleted",
    "student/card-failed",
    "student/plan-ended",
    "parent/payment-coming",
    "student/payment-coming",
    "student/renewal-coming",
    "parent/renewal-coming",
    "student/plan-canceled",
    "parent/plan-canceled",
    "student/plan-paused",
    "parent/plan-paused",
    "student/plan-back",
    "parent/plan-back",
    "student/plan-closed",
    "tutor/student-refunded",
    "tutor/school-call",
    "parent/card-failed",
    "parent/plan-ended",
    "parent/refunded",
    "tutor/tutor-card-failed",
    "tutor/tutor-plan-ended",
    "tutor/welcome-team",
    "tutor/class-handed",
    "tutor/school-role",
    "tutor/school-removed",
  ];
  it("has something that sends each one, and a sample to show for it", () => {
    expect([...Object.keys(READERS), ...AT_ONCE].sort()).toEqual([...MAIL_IDS].sort());
    const drawn = SAMPLES.map((s) => `${s.to}/${s.id}`);
    expect(MAIL_IDS.filter((id) => !drawn.includes(id))).toEqual([]);
  });
  it("leaves out a switch it does not know", async () => {
    t.answer = on({ "student/gone": "2026-12-01T00:00:00Z" });
    expect((await mailsOn()).size).toBe(0);
  });
});
