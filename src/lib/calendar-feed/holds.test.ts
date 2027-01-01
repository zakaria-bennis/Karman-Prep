// A student's calendar link holds what its words say: their 1:1 sessions, live classes and due dates, the workshops
// they saved a spot in, and an outside tutor's sessions. Invented students (src/test/memory-student*.ts).
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));

import { buildFeedForToken } from "./server";

const now = Date.now();
const iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
const TOKEN = "S".repeat(43);
const ROOM = "https://zoom.example/room";

type Tables = Record<string, Record<string, unknown>[]>;
/** The calendar's lines, each folded one put back together. */
async function feed(tables: Tables, down: string | null = null) {
  const own = { calendar_feed_tokens: [{ token: TOKEN, user_id: MADE_UP.userId }] };
  state.db = memorySupabase({ ...tables, ...own }, { fails: (table) => table === down });
  const ics = (await buildFeedForToken(TOKEN, "https://k.test", new Date(now)))!;
  return ics.replace(/\r\n /g, "");
}
const workshop = (id: string, title: string) => ({
  ...{ id, title, kind: "workshop", host_user_id: null, cancelled_at: null },
  ...{ starts_at: iso(48), ends_at: iso(49), join_url: `https://zoom.example/${id}` },
});

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

/** A class's student: one class ahead with no meeting of its own, and homework from their tutor. */
const inClass = (): Tables => {
  const base = taughtStudent("cohort", now) as Tables;
  const tutor = base.tutor_assignments[0].tutor_user_id as string;
  const slot = { tutor_id: tutor, cohort_id: base.cohorts[0].id, zoom_join_url: null };
  return {
    ...base,
    sessions: [
      {
        ...{ ...slot, id: "class-1", status: "scheduled" },
        ...{ scheduled_start: iso(5), scheduled_end: iso(6) },
      },
      {
        ...{ ...slot, id: "class-off", status: "cancelled" },
        ...{ scheduled_start: iso(7), scheduled_end: iso(8) },
      },
    ],
    tutor_settings: [{ tutor_user_id: tutor, zoom_link: ROOM }],
  };
};

it("a class's student finds the class with a way in, and each piece of homework on its day", async () => {
  const tables = inClass();
  const ics = await feed(tables);
  expect(ics).toContain("UID:session-class-1-");
  expect(ics).toContain("SUMMARY:Karman small-group class with Tutor");
  expect(ics).toContain(`LOCATION:${ROOM}`);
  expect(ics).not.toContain("class-off");
  const given = tables.tutor_homework.filter((w) => w.status === "assigned");
  expect(given.length).toBeGreaterThan(0);
  for (const work of given) {
    const [event] = ics.split("BEGIN:VEVENT").filter((e) => e.includes(`UID:homework-${work.id}-`));
    expect(event).toContain(`DTSTART;VALUE=DATE:${(work.due_on as string).replaceAll("-", "")}`);
    expect(event).toContain("SUMMARY:Homework due: ");
  }
  const off = tables.tutor_homework.find((w) => w.status === "cancelled")!;
  expect(ics).not.toContain(off.id as string);
});

it("finished homework is off the calendar, and what is left stays", async () => {
  const tables = inClass();
  const [practice] = tables.catalog_assignments;
  const [first, ...rest] = tables.tutor_homework.filter((w) => w.status === "assigned");
  const before = await feed(tables);
  expect(before).toContain(`UID:homework-${first.id}-`);
  expect(before).toContain(`UID:practice-${practice.id}-`);
  first.status = "completed";
  tables.catalog_practice_sessions = [
    {
      ...{ id: "p1", student_id: MADE_UP.clerkId, skill_id: practice.catalog_skill_id },
      ...{ assignment_id: practice.id, started_at: iso(-2), completed_at: iso(-1) },
    },
  ];
  const ics = await feed(tables);
  expect(ics).not.toContain(first.id as string);
  expect(ics).not.toContain(`UID:practice-${practice.id}-`);
  for (const work of rest) expect(ics).toContain(`UID:homework-${work.id}-`);
});

it("a school's student finds the work of their class", async () => {
  // none of it finished yet
  const tables = {
    ...(taughtStudent("school", now) as Tables),
    ...{ exam_sittings: [], quiz_runs: [] },
  } as Tables;
  const ics = await feed(tables);
  for (const work of tables.school_assignments) expect(ics).toContain(`UID:homework-${work.id}-`);
});

it("holds the workshops they saved a spot in and no other, while their plan has workshops", async () => {
  const live = {
    live_events: [workshop("w1", "Mental math"), workshop("w2", "Essay day")],
    live_event_rsvps: [{ event_id: "w1", user_id: MADE_UP.userId, created_at: iso(-1) }],
  };
  const ics = await feed({ ...memoryStudent({ nowMs: now, plan: "pro" }), ...live } as Tables);
  expect(ics).toContain("SUMMARY:Workshop: Mental math");
  expect(ics).toContain("LOCATION:https://zoom.example/w1");
  expect(ics).not.toContain("Essay day");
  const free = await feed({ ...memoryStudent({ nowMs: now, plan: "free" }), ...live } as Tables);
  expect(free).not.toContain("Mental math");
});

it("holds an outside tutor's sessions while they are on that tutor's code", async () => {
  const base = memoryStudent({ nowMs: now, plan: "private-10" }) as Tables;
  const own = { student_user_id: MADE_UP.userId, minutes: 60, canceled_at: null, join_url: null };
  const on = (removed_at: string | null): Tables => ({
    ...base,
    users: [
      ...base.users,
      { id: "out", clerk_id: "c_out", role: "affiliate_tutor", first_name: "Joan" },
    ],
    tutor_affiliates: [{ id: "af1", tutor_user_id: "out" }],
    tutor_affiliate_redemptions: [
      { affiliate_id: "af1", student_user_id: MADE_UP.userId, removed_at },
    ],
    tutor_own_sessions: [{ ...own, id: "o1", tutor_user_id: "out", starts_at: iso(3) }],
  });
  expect(await feed(on(null))).toContain("SUMMARY:Session with Joan");
  expect(await feed(on(iso(-1)))).not.toContain("Session with Joan");
});

it.each(["sessions", "live_event_rsvps", "tutor_own_sessions", "cohort_homework"])(
  "is refused, never shorter, when %s can't be read",
  async (table) => {
    await expect(feed(inClass(), table)).rejects.toThrow();
  }
);
