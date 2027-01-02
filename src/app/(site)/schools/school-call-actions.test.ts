import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  fake: null as null | { ops: FakeOp[] },
}));
const day = vi.hoisted(() => ({ room: true }));
vi.mock("@/lib/security/day-limit", () => ({
  FORM_A_DAY: 300,
  connectionRoomToday: async () => day.room,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase: make } = await import("@/test/fake-supabase");
  return {
    createAdminClient: () => {
      const f = make((op) => db.answer(op));
      db.fake ??= f; // the request's own; the emails read their switch with another
      return f.client;
    },
  };
});
// nobody is ever added to an audience; the only emails are the founder's note and the school's own
const mail = vi.hoisted(() => ({ send: vi.fn(), waitlist: vi.fn(), once: vi.fn() }));
vi.mock("@/lib/mail/again", () => ({ sendOnce: mail.once }));
vi.mock("@/lib/mail/capture", () => ({ captured: async () => false }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "Karman",
  resend: { emails: { send: mail.send } },
}));
vi.mock("@/lib/integrations/resend/emails", () => ({ addToWaitlist: mail.waitlist }));

import { submitSchoolCall } from "./school-call-actions";

const good = {
  school: "Lakeview High School",
  role: "Principal",
  students: "500 to 1,000",
  start: "Next school year",
  name: "Dana Reyes",
  email: "Dana@Lakeview.org",
  phone: "512 555 0142",
  callTime: "After school",
  website: "",
};
const ops = () => db.fake?.ops ?? [];
const on = (table: string, action: FakeOp["action"]) =>
  ops().filter((o) => o.table === table && o.action === action);

beforeEach(() => {
  vi.clearAllMocks();
  db.answer = () => ({});
  db.fake = null;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  vi.useFakeTimers({ now: new Date("2026-11-13T18:00:00Z"), toFake: ["Date"] }); // a Friday
});

afterEach(() => vi.useRealTimers());

describe("submitSchoolCall", () => {
  it("keeps nothing and says so once the day's requests from a connection are used", async () => {
    day.room = false;
    expect(await submitSchoolCall(good)).toEqual({ ok: false, error: "many" });
    day.room = true;
    expect(on("marketing_leads", "upsert")).toHaveLength(0);
  });

  it("stores the request under school_call with its answers, and adds a CRM contact", async () => {
    expect(await submitSchoolCall(good)).toEqual({ ok: true });
    expect(on("marketing_leads", "upsert")[0]).toMatchObject({
      payload: {
        email: "dana@lakeview.org",
        source: "school_call",
        name: "Dana Reyes",
        details: {
          school: "Lakeview High School",
          schoolRole: "Principal",
          students: "500 to 1,000",
          starting: "Next school year",
          phone: "512 555 0142",
          callTime: "After school",
        },
      },
      options: { onConflict: "email,source" },
    });
    expect(on("crm_contacts", "upsert")[0]).toMatchObject({
      payload: { contact_key: "dana@lakeview.org" },
      options: { ignoreDuplicates: true },
    });
    expect(on("crm_tags", "upsert")[0]?.payload).toEqual({
      contact_key: "dana@lakeview.org",
      tag: "school",
    });
    expect(on("crm_tasks", "insert")[0]?.payload).toEqual({
      contact_key: "dana@lakeview.org",
      title: "Call back about Lakeview High School",
      due_on: "2026-11-16",
    });
    expect(mail.send).not.toHaveBeenCalled();
    expect(mail.waitlist).not.toHaveBeenCalled();
  });

  it("keeps optional answers out when they're blank, and doesn't repeat an open follow-up", async () => {
    db.answer = (op) =>
      op.table === "crm_tasks" && op.action === "select" ? { data: [{ id: "t1" }] } : {};
    await submitSchoolCall({ ...good, phone: "", callTime: "" });
    const details = (on("marketing_leads", "upsert")[0]?.payload as { details: object }).details;
    expect(details).not.toHaveProperty("phone");
    expect(details).not.toHaveProperty("callTime");
    expect(on("crm_tasks", "insert")).toHaveLength(0);
  });

  it("tells the founder at once, and the school once a day while its switch is on", async () => {
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
    vi.stubEnv("RESEND_API_KEY", "test");
    await submitSchoolCall(good);
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(mail.send.mock.calls[0][0]).toMatchObject({
      to: "founder@example.com",
      replyTo: "dana@lakeview.org",
      subject: "A school asked for a call: Lakeview High School",
    });
    expect(mail.send.mock.calls[0][0].text).toContain("Phone: 512 555 0142");
    expect(mail.once).not.toHaveBeenCalled();

    db.answer = (op) =>
      op.table === "mail_switches"
        ? { data: [{ mail: "tutor/school-call", changed_at: "2026-11-01T00:00:00Z" }] }
        : {};
    await submitSchoolCall(good);
    expect(mail.once.mock.calls[0][0]).toMatchObject({
      id: "tutor/school-call",
      key: "tutor/school-call:call:2026-11-13:dana@lakeview.org",
      to: "dana@lakeview.org",
    });
    vi.unstubAllEnvs();
  });

  it("refuses what the screen refuses, field by field, and writes nothing", async () => {
    const r = await submitSchoolCall({ ...good, role: "Janitor", email: "dana@", school: "" });
    expect(r.ok).toBe(false);
    expect(Object.keys((r as { fields: object }).fields).sort()).toEqual([
      "email",
      "role",
      "school",
    ]);
    expect(ops()).toHaveLength(0);
  });

  it("answers a filled bot trap like a person, and keeps nothing", async () => {
    expect(await submitSchoolCall({ ...good, website: "spam" })).toEqual({ ok: true });
    expect(ops()).toHaveLength(0);
  });

  it("says it didn't go through when the request can't be stored", async () => {
    db.answer = (op) =>
      op.table === "marketing_leads" ? { error: { message: "relation does not exist" } } : {};
    expect(await submitSchoolCall(good)).toEqual({ ok: false, error: "server" });
    expect(on("crm_contacts", "upsert")).toHaveLength(0);
  });

  it("says it didn't go through when there's no database, rather than pretending", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(await submitSchoolCall(good)).toEqual({ ok: false, error: "server" });
    expect(db.fake).toBeNull();
  });

  it("still counts the request as received when only the CRM extras fail", async () => {
    db.answer = (op) => (op.table === "crm_contacts" ? { error: { message: "no table" } } : {});
    expect(await submitSchoolCall(good)).toEqual({ ok: true });
    expect(on("marketing_leads", "upsert")).toHaveLength(1);
  });
});
