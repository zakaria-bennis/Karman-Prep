// Only the student joins a session or a class on Zoom (founder, 2026-12-31): everything a parent is sent about one
// is searched here for a Zoom address. The student's own copies keep theirs. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MADE_UP } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown }, send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/mail/send", () => ({ sendMail: state.send }));

import { emailBooked, emailCanceled, emailMoved, loadBookingPeople } from "@/lib/bookings/emails";
import { buildFeedForToken } from "@/lib/calendar-feed/server";
import { sessionsFor } from "@/lib/parent/server";
import { untypedAdmin } from "@/lib/school/db";
import type { BookingRow } from "@/lib/supabase/queries/bookings";

const now = Date.now();
const iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
const MUM = "00000000-0000-4000-8000-0000000000aa";
const [HERS, THEIRS] = ["P".repeat(43), "S".repeat(43)];
const LINK = /zoom|join|example\.com\/class/i;
let bookings: Record<string, unknown>[];

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "made-up");
  state.send.mockReset().mockResolvedValue(true);
  const base = taughtStudent("cohort", now);
  const tutor = base.tutor_assignments[0].tutor_user_id;
  const at = { student_id: MADE_UP.userId, tutor_id: tutor, status: "scheduled" };
  const mail = { confirmation_email_sent: false, cancellation_email_sent: false };
  const slot = { ...at, ...mail, scheduled_start: iso(-0.2), scheduled_end: iso(0.8) };
  bookings = [
    { ...slot, id: "own", plan_tier: "private", zoom_join_url: "https://zoom.us/j/1" },
    { ...slot, id: "class", plan_tier: "small_group", zoom_join_url: "https://zoom.us/j/2" },
  ];
  const mum = { id: MUM, clerk_id: "user_invented_mum", role: "parent", first_name: "Mara" };
  state.db = memorySupabase({
    ...base,
    users: [
      ...base.users.map((u) => ({ email: `${u.id}@example.invalid`, time_zone: null, ...u })),
      { ...mum, email: "mum@example.invalid", time_zone: null },
    ],
    // the tutor's personal meeting link, used when a session has none of its own
    tutor_settings: [{ tutor_user_id: tutor, zoom_link: "https://zoom.us/j/3" }],
    bookings,
    parent_student_links: [{ parent_user_id: MUM, student_user_id: MADE_UP.userId }],
    calendar_feed_tokens: [
      { token: HERS, user_id: MUM, owner: { ...mum } },
      { token: THEIRS, user_id: MADE_UP.userId },
    ],
  });
});

describe("a session or a class, for a parent", () => {
  it("has its time and no link in the portal, while it runs too", async () => {
    const child = {
      ...{ id: MADE_UP.userId, clerkId: MADE_UP.clerkId },
      ...{ firstName: "Ada", name: "Ada" },
    };
    const { upcoming } = await sessionsFor(untypedAdmin(), child, new Date(now));
    expect(upcoming.map((u) => u.id)).toEqual(expect.arrayContaining(["own", "class"]));
    expect(upcoming.map((u) => u.startsAt)).toContain(bookings[0].scheduled_start);
    // the class meetings themselves (the sessions table) carry a link of their own
    expect(upcoming.some((u) => u.kind === "Cohort class")).toBe(true);
    expect(JSON.stringify(upcoming)).not.toMatch(LINK);
  });

  it("is in the calendar they subscribe to with its time, their own portal and no link", async () => {
    const all = (await buildFeedForToken(HERS, "https://k.test"))!.replace(/\r\n /g, "");
    for (const id of ["session-own", "session-class"]) expect(all).toContain(id);
    expect(all).toContain(`/dashboard/parent?child=${MADE_UP.userId}`);
    expect(all).not.toMatch(LINK);
    expect(await buildFeedForToken(THEIRS, "https://k.test")).toContain("zoom.us/j/1");
  });

  it("is booked, moved and canceled in emails whose words and invite have no link", async () => {
    const people = (await loadBookingPeople(bookings[0] as never))!;
    const row = bookings[0] as unknown as BookingRow;
    const how = { late: false, forfeit: false, by: null };
    await emailBooked(row, people, null);
    await emailMoved(row, people, null, new Date(now - 9e7));
    await emailCanceled(row, people, null, how);
    const sent = (to: string) =>
      state.send.mock.calls
        .filter(([t]) => t === to)
        .map(([, mail, { attachments }]) =>
          [JSON.stringify(mail), Buffer.from(attachments[0].content, "base64").toString()]
            .join("\n")
            .replace(/\r\n /g, "")
        );
    expect(sent("mum@example.invalid")).toHaveLength(3);
    for (const said of sent("mum@example.invalid")) {
      expect(said).toContain("BEGIN:VEVENT");
      expect(said).not.toMatch(LINK);
    }
    // the student's own are as they were
    expect(sent(people.student.email)).toHaveLength(3);
    for (const said of sent(people.student.email)) expect(said).toContain("zoom.us/j/1");

    // a class's too
    state.send.mockClear();
    await emailBooked(bookings[1] as unknown as BookingRow, people, null);
    expect(sent("mum@example.invalid")[0]).not.toMatch(LINK);
    expect(sent(people.student.email)[0]).toContain("zoom.us/j/2");
  });
});
