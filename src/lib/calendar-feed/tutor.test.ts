// A tutor's private calendar link: only what they teach, the first name and the link to join.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const world = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  notes: [] as Record<string, unknown>[],
  active: true,
  scope: { studentClerkIds: [] as string[], cohorts: [] as { id: string; name: string }[] },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let rows = [...(world.tables[table] ?? [])];
      const q: Record<string, unknown> = {};
      const same = () => q;
      const keep = (f: (r: Row) => boolean) => ((rows = rows.filter(f)), q);
      Object.assign(q, {
        ...Object.fromEntries(
          ["select", "gte", "lte", "order", "limit", "not", "or"].map((m) => [m, same])
        ),
        range: (a: number, b: number) => ((rows = rows.slice(a, b + 1)), q),
        update: (r: Row) => (world.notes.push(r), q),
        eq: (k: string, v: unknown) => keep((r) => k.includes(".") || r[k] === v),
        neq: (k: string, v: unknown) => keep((r) => r[k] !== v),
        is: (k: string, v: unknown) => keep((r) => (r[k] ?? null) === v),
        in: (k: string, v: unknown[]) => keep((r) => v.includes(r[k])),
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) =>
          Promise.resolve({ data: rows.slice(0, 1000), error: null }).then(ok),
      });
      return q;
    },
  }),
}));
vi.mock("@/lib/supabase/queries/tutor", () => ({ fetchTutorScope: async () => world.scope }));
vi.mock("@/lib/tutor-affiliate/plan-bridge", () => ({
  planBilling: { subscriptionFor: async () => (world.active ? { status: "active" } : null) },
}));
vi.mock("@/lib/tutor-affiliate/rules", () => ({
  affiliateAccess: (s: unknown) => (s ? "active" : "ended"),
}));

import { buildFeedForToken } from "./server";
import { readerOf } from "./tutor";

const NOW = new Date("2026-12-29T12:00:00Z");
const own = "O".repeat(43);
const staff = "S".repeat(43);
const at = { starts_at: "2027-01-05T22:00:00+00:00", minutes: 60, canceled_at: null };
const held = {
  scheduled_start: "2027-01-06T22:00:00Z",
  scheduled_end: "2027-01-06T23:00:00Z",
  status: "scheduled",
};
const feed = (token: string, agent: string | null = null) =>
  buildFeedForToken(token, "https://karmanprep.com", NOW, agent);
const events = (ics: string | null) => ics!.match(/^SUMMARY:.*$/gm)?.map((l) => l.slice(8)) ?? [];

beforeEach(() => {
  world.notes = [];
  world.active = true;
  world.scope = { studentClerkIds: [], cohorts: [{ id: "k1", name: "Saturday class" }] };
  world.tables = {
    calendar_feed_tokens: [
      {
        token: own,
        user_id: "priya",
        owner: { id: "priya", role: "affiliate_tutor", clerk_id: "c1" },
      },
      { token: staff, user_id: "sam", owner: { id: "sam", role: "tutor", clerk_id: "c2" } },
    ],
    tutor_own_sessions: [
      { id: "s1", tutor_user_id: "priya", student_user_id: "ethan", join_url: null, ...at },
      { id: "s2", tutor_user_id: "other", student_user_id: "maya", join_url: null, ...at },
      { id: "s3", tutor_user_id: "priya", student_user_id: "left", join_url: null, ...at },
      {
        id: "s4",
        tutor_user_id: "priya",
        student_user_id: "ethan",
        join_url: null,
        ...at,
        canceled_at: "x",
      },
    ],
    tutor_affiliate_redemptions: [{ student_user_id: "ethan", removed_at: null }],
    tutor_settings: [
      { tutor_user_id: "priya", zoom_link: "https://zoom.us/j/1" },
      { tutor_user_id: "sam", zoom_link: "https://zoom.us/j/2" },
    ],
    users: [{ id: "ethan", first_name: "Ethan", last_name: "Cole", email: "ethan@example.com" }],
    bookings: [
      {
        id: "b1",
        tutor_id: "sam",
        cohort_id: null,
        zoom_join_url: null,
        zoom_start_url: "https://zoom.us/s/host-key",
        student: { first_name: "Maya", last_name: "Reed" },
        ...held,
      },
      { id: "b2", tutor_id: "other", cohort_id: null, student: { first_name: "Leo" }, ...held },
    ],
    sessions: [
      { id: "c1", cohort_id: "k1", zoom_join_url: "https://zoom.us/j/3", ...held },
      { id: "c2", cohort_id: "k2", zoom_join_url: null, ...held },
      { id: "c3", cohort_id: "k1", zoom_join_url: null, ...held, status: "cancelled" },
    ],
  };
});

describe("a tutor's calendar link", () => {
  it("an outside tutor's own sessions with students on their code, and no one else's", async () => {
    const ics = await feed(own);
    expect(events(ics)).toEqual(["SAT with Ethan"]);
    expect(ics).toContain("DTSTART:20270105T220000Z");
    expect(ics).toContain("https://zoom.us/j/1");
    expect(ics).not.toMatch(/Cole|ethan@|score/);
  });

  it("a Karman tutor's classes and Private sessions, never the host's link", async () => {
    const ics = await feed(staff);
    expect(events(ics).sort()).toEqual(["SAT with Maya", "Saturday class"]);
    expect(ics).not.toMatch(/host-key|Reed/);
  });

  it("is empty once the plan has ended, so the sessions leave the calendar", async () => {
    world.active = false;
    expect(events(await feed(own))).toEqual([]);
  });

  it("notes whose app read it and when, and keeps nothing else of it", async () => {
    await feed(own, "iOS/27.1 (24B80) dataaccessd/1.0");
    expect(world.notes).toEqual([{ fetched_at: NOW.toISOString(), fetched_by: "apple" }]);
    expect(await feed("N".repeat(43), "x")).toBeNull();
    expect(world.notes).toHaveLength(1);
  });

  it("knows Apple's, Google's and Microsoft's readers, and says 'other' for the rest", () => {
    expect(readerOf("macOS/27.0 (26A123) CalendarAgent/1000")).toBe("apple");
    expect(readerOf("Google-Calendar-Importer")).toBe("google");
    expect(readerOf("Microsoft.Exchange/15.20")).toBe("microsoft");
    expect(readerOf("curl/8.7")).toBe("other");
    expect(readerOf(null)).toBe("other");
  });
});

it("gives a tutor every session, past the thousand one read of the database gives", async () => {
  world.tables.bookings = Array.from({ length: 1001 }, (_, i) => ({
    ...held,
    id: `b${i}`,
    tutor_id: "sam",
    cohort_id: null,
    student: { first_name: "Maya" },
  }));
  expect(events(await feed(staff)).filter((e) => e === "SAT with Maya")).toHaveLength(1001);
});
