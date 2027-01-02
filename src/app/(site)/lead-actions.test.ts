import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ upsert: vi.fn(), error: null as null | { message: string } }));
const mail = vi.hoisted(() => ({ send: vi.fn(), waitlist: vi.fn() }));
const day = vi.hoisted(() => ({ room: true }));
vi.mock("@/lib/security/day-limit", () => ({
  FORM_A_DAY: 300,
  connectionRoomToday: async () => day.room,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => {
        const q = { eq: () => q, maybeSingle: async () => ({ data: null, error: null }) };
        return q;
      },
      upsert: (...a: unknown[]) => (db.upsert(...a), Promise.resolve({ error: db.error })),
    }),
  }),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  resend: { emails: { send: mail.send } },
  FROM: "hello@karmanprep.com",
}));
vi.mock("@/lib/integrations/resend/emails", () => ({ addToWaitlist: mail.waitlist }));

import { submitLead } from "./lead-actions";

beforeEach(() => {
  vi.clearAllMocks();
  // the call's time must fall in the picker's window, counted from today
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-09T18:00:00Z"));
  db.error = null;
  mail.send.mockResolvedValue({ data: { id: "1" }, error: null });
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  process.env.ADMIN_NOTIFICATION_EMAIL = "admin@example.com";
  process.env.RESEND_API_KEY = "re_test";
});
afterEach(() => vi.useRealTimers());

/** A free-call request as CallForm sends it. */
const call = (over: Record<string, string> = {}) => ({
  email: " Parent@Example.com ",
  name: "Dana",
  phone: "512 555 0142",
  slot: "2026-12-10 5:15 pm",
  zone: "America/Chicago",
  company: "",
  ...over,
});

describe("submitLead", () => {
  it("keeps nothing and says so once the day's requests from a connection are used", async () => {
    day.room = false;
    expect(await submitLead("call", call())).toEqual({ ok: false, error: "many" });
    day.room = true;
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("records a free-call request with its answers, under private tutoring", async () => {
    const r = await submitLead("call", call());
    expect(r).toEqual({ ok: true });
    expect(db.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "parent@example.com",
        source: "private",
        name: "Dana",
        details: { phone: "512 555 0142", slot: "2026-12-10 5:15 pm", zone: "America/Chicago" },
      }),
      { onConflict: "email,source" }
    );
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "admin@example.com", replyTo: "parent@example.com" })
    );
  });

  it("refuses what the screen refuses, field by field, and writes nothing", async () => {
    const r = await submitLead("call", call({ email: "parent@", name: "", phone: "12" }));
    expect(r.ok).toBe(false);
    expect(Object.keys((r as { fields: object }).fields).sort()).toEqual([
      "email",
      "name",
      "phone",
    ]);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("only accepts a call time in the form's own shape", async () => {
    const r = await submitLead("call", call({ slot: "Tomorrow" }));
    expect(r.ok).toBe(false);
    expect(Object.keys((r as { fields: object }).fields)).toEqual(["slot"]);
  });

  it("takes no other form: the old program application is gone", async () => {
    const r = await submitLead("apply" as "call", {
      email: "a@b.co",
      latest: "1180",
      target: "1400",
      date: "January 4",
    });
    expect(r).toEqual({ ok: false, error: "server" });
    expect(db.upsert).not.toHaveBeenCalled();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("answers a filled bot trap like a person, and keeps nothing", async () => {
    const r = await submitLead("call", call({ company: "spam inc" }));
    expect(r).toEqual({ ok: true });
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("sends the whole lead to the admin inbox when the database fails, and says received", async () => {
    db.error = { message: "table missing" };
    const r = await submitLead("call", call());
    expect(r).toEqual({ ok: true });
    const sent = mail.send.mock.calls[0][0] as { to: string; text: string };
    expect(sent.to).toBe("admin@example.com");
    expect(sent.text).toContain("only record of this lead");
    expect(sent.text).toContain("parent@example.com");
    expect(sent.text).toContain("512 555 0142");
  });

  it("takes the longest first and last name the form does", async () => {
    const name = `${"M".repeat(30)} ${"F".repeat(30)}`;
    expect(await submitLead("call", call({ name }))).toEqual({ ok: true });
    const r = await submitLead("call", call({ name: "M".repeat(200) }));
    expect(JSON.stringify(r)).not.toContain("Too big");
  });

  it("gives the office the Central hour, and the caller's own beside it", async () => {
    const text = async (over: Record<string, string>) => {
      await submitLead("call", call({ slot: "2026-12-11 1:15 pm", ...over }));
      return (mail.send.mock.calls.at(-1)![0] as { text: string }).text;
    };
    const far = await text({ zone: "Pacific/Honolulu" });
    expect(far).toMatch(/Call at: Friday, December 11, 2026 at 1:15\sPM, Central Time/);
    expect(far).toMatch(
      /On their clock: Friday, December 11, 2026 at 9:15\sAM \(Pacific\/Honolulu\)/
    );
    expect(far).not.toMatch(/^(slot|zone):/m);
    expect(await text({ zone: "America/Chicago" })).not.toContain("On their clock");
    expect(await text({ zone: "Nowhere/Here" })).toContain("Central Time");
  });

  it("says so when both the database and the admin email fail", async () => {
    db.error = { message: "down" };
    mail.send.mockResolvedValue({ data: null, error: { message: "resend down" } });
    const r = await submitLead("call", call());
    expect(r).toEqual({ ok: false, error: "server" });
    expect(mail.waitlist).not.toHaveBeenCalled();
  });
});
