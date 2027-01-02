// The session reminders' real reads and writes, against the LOCAL database: who is written to, once
// each, and that the unsubscribe holds. Its own made-up people and sessions in 2031, deleted again
// after. The email provider is stood in for: nothing is sent.
// Runs only when REMINDERS_LOCAL=1 and the Supabase URL is this machine's own:
//   REMINDERS_LOCAL=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=... \
//     npx vitest run session-reminders/cron.local
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mail = vi.hoisted(() => ({
  send: vi.fn(async (_: { to: string; subject: string; html: string }) => ({
    data: { id: "made-up" },
    error: null,
  })),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "Karman <x@example.invalid>",
  resend: { emails: { send: mail.send } },
}));
import { POST as stopPost } from "@/app/api/email/stop/route";
import { untypedAdmin } from "@/lib/school/db";
import { runRemindersNow } from "./cron";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const local =
  process.env.REMINDERS_LOCAL === "1" && /^http:\/\/(127\.0\.0\.1|localhost):/.test(url);

/** 4:10 pm in Los Angeles, the day before everything below. */
const NOW = new Date("2031-01-15T00:10:00Z");
const at = (hour: number) => new Date(Date.UTC(2031, 0, 15, hour)).toISOString();
const TAG = `reminders-${process.pid}`;
const person = (name: string) => ({
  id: crypto.randomUUID(),
  clerk_id: `${TAG}-${name}`,
  email: `${TAG}-${name}@example.invalid`,
  first_name: name,
  time_zone: "America/Los_Angeles",
});
const [maya, leo, parent, sam, priya, ken, gone] = [
  "Maya",
  "Leo",
  "Pat",
  "Sam",
  "Priya",
  "Ken",
  "Gone",
].map(person);
const everyone = [maya, leo, parent, sam, priya, ken, gone];
const cohort = crypto.randomUUID();
/** More classes on one day than one read can name. */
const others = Array.from({ length: 230 }, () => crypto.randomUUID());
const event = crypto.randomUUID();
const off = crypto.randomUUID();

process.env.RESEND_API_KEY ||= "made-up";
describe.skipIf(!local)("session reminders on the local database", () => {
  const db = () => untypedAdmin();
  const put = async (table: string, rows: object | object[]) => {
    const { error } = await db().from(table).insert(rows);
    if (error) throw new Error(`${table}: ${error.message}`);
  };
  const run = async () => {
    mail.send.mockClear();
    const result = await runRemindersNow(NOW);
    return {
      result,
      mail: mail.send.mock.calls.map(([m]) => [m.to.replace(`${TAG}-`, ""), m.subject]).sort(),
    };
  };

  beforeAll(async () => {
    vi.stubEnv("SESSION_REMINDERS", "on");
    vi.stubEnv("CRON_SECRET", "local-test");
    await put("users", everyone);
    await put("parent_student_links", [
      { parent_user_id: parent.id, student_user_id: maya.id },
      { parent_user_id: parent.id, student_user_id: leo.id },
      { parent_user_id: parent.id, student_user_id: ken.id },
    ]);
    // Priya is an outside tutor: Ken is on her code, and Gone was
    const ids = { id: crypto.randomUUID(), code: crypto.randomUUID() };
    await put("tutor_affiliates", { id: ids.id, tutor_user_id: priya.id });
    await put("tutor_affiliate_codes", {
      id: ids.code,
      affiliate_id: ids.id,
      code: `TEST-${ids.code.slice(0, 4).toUpperCase().replace(/[01]/g, "2")}`,
    });
    const on = { affiliate_id: ids.id, code_id: ids.code };
    await put("tutor_affiliate_redemptions", { ...on, student_user_id: ken.id });
    const own = { tutor_user_id: priya.id, starts_at: at(22), minutes: 60 };
    await put("tutor_own_sessions", [
      { ...own, student_user_id: ken.id },
      { ...own, student_user_id: ken.id, starts_at: at(20), canceled_at: at(0) },
      { ...own, student_user_id: gone.id },
    ]);
    const booking = { student_id: maya.id, tutor_id: sam.id, plan_tier: "private" };
    await put("bookings", [
      { ...booking, scheduled_start: at(24), scheduled_end: at(25), status: "scheduled" },
      { ...booking, scheduled_start: at(20), scheduled_end: at(21), status: "cancelled" },
    ]);
    const { data } = await db().from("sat_dates").select("test_date").limit(1).single();
    await put(
      "cohorts",
      [cohort, ...others].map((id) => ({
        id,
        name: TAG,
        tier: "group",
        sat_date: (data as { test_date: string }).test_date,
        tutor_user_id: sam.id,
        max_size: 9,
      }))
    );
    await put("cohort_members", { cohort_id: cohort, user_id: leo.id });
    await put(
      "sessions",
      [cohort, ...others].map((cohort_id) => ({
        tutor_id: sam.id,
        cohort_id,
        scheduled_start: at(23),
        scheduled_end: at(24),
      }))
    );
    const workshop = { kind: "workshop", starts_at: at(21), ends_at: at(22) };
    await put("live_events", [
      { ...workshop, id: event, title: "Commas" },
      { ...workshop, id: off, title: "Called off", cancelled_at: at(0) },
    ]);
    await put("live_event_rsvps", [
      { event_id: event, user_id: leo.id },
      { event_id: off, user_id: leo.id },
    ]);
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db().from("live_events").delete().in("id", [event, off]);
    await db().from("sessions").delete().eq("tutor_id", sam.id);
    await db().from("bookings").delete().eq("student_id", maya.id);
    await db().from("cohorts").delete().eq("tutor_user_id", sam.id);
    await db()
      .from("users")
      .delete()
      .in(
        "id",
        everyone.map((u) => u.id)
      );
  });

  it("one email each, the day before, and never a second", async () => {
    const first = await run();
    expect(first.result).toEqual({ on: true, sent: 6, failed: 0, left: 0 });
    expect(first.mail).toEqual([
      ["Ken@example.invalid", "Tomorrow at 2:00 PM: Session with Priya"],
      ["Leo@example.invalid", "Tomorrow: 2 sessions, first at 1:00 PM"],
      ["Maya@example.invalid", "Tomorrow at 4:00 PM: 1:1 session with Sam"],
      ["Pat@example.invalid", "Ken, tomorrow at 2:00 PM: Session with Priya"],
      ["Pat@example.invalid", "Leo, tomorrow at 3:00 PM: Live class with Sam"],
      ["Pat@example.invalid", "Maya, tomorrow at 4:00 PM: 1:1 session with Sam"],
    ]);
    const { data } = await db()
      .from("session_reminder_log")
      .select("status")
      .in(
        "user_id",
        everyone.map((u) => u.id)
      );
    expect(data).toEqual(Array(7).fill({ status: "sent" }));
    expect((await run()).mail).toEqual([]);
  });

  it("a session moved to another time is reminded of again; two runs at once send it once", async () => {
    await db()
      .from("bookings")
      .update({ scheduled_start: at(19), scheduled_end: at(20) })
      .eq("student_id", maya.id)
      .eq("status", "scheduled");
    mail.send.mockClear();
    await Promise.all([runRemindersNow(NOW), runRemindersNow(NOW)]);
    expect(mail.send.mock.calls.map(([m]) => m.to).sort()).toEqual([maya.email, parent.email]);
  });

  it("the link in the email stops them for that person only", async () => {
    const html = mail.send.mock.calls.find(([m]) => m.to === parent.email)![0].html;
    const stop = /href="([^"]*email\/stop[^"]*)"/.exec(html)![1].replaceAll("&amp;", "&");
    expect((await stopPost(new Request(stop, { method: "POST" }))).status).toBe(200);
    await db()
      .from("bookings")
      .update({ scheduled_start: at(18), scheduled_end: at(19) })
      .eq("student_id", maya.id)
      .eq("status", "scheduled");
    expect((await run()).mail.map(([to]) => to)).toEqual(["Maya@example.invalid"]);
  });
});
