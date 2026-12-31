import { beforeEach, describe, expect, it, vi } from "vitest";

/** The admin claims and class lists never read a failed start read as "no start" (PR 472 review,
 *  L1): the start is "unknown" there, and the pages say it could not be read. Invented people. */
const tables = vi.hoisted(() => ({}) as Record<string, Record<string, unknown>[]>);
const starts = vi.hoisted(() => ({ fail: false }));

vi.mock("server-only", () => ({}));
vi.mock("./db", async (orig) => {
  const real = await orig<typeof import("./db")>();
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase(tables).client;
  return { ...real, adb: () => db };
});
vi.mock("@/lib/portal/exam-scores", () => ({ loadScoredExams: vi.fn(async () => new Map()) }));
vi.mock("@/lib/guarantee/official-start", async (orig) => {
  const real = await orig<typeof import("@/lib/guarantee/official-start")>();
  return {
    ...real,
    loadOfficialStarts: vi.fn(async (_db: unknown, ids: string[]) => {
      if (starts.fail) throw new Error("down");
      return new Map(ids.map((id) => [id, real.NO_START]));
    }),
  };
});

import { startStanding, NO_START, UNKNOWN_START } from "@/lib/guarantee/official-start";
import { loadGuaranteed } from "./claims";
import { loadClass } from "./classes";

const KID = "user_invented_kid";
const USER = "00000000-0000-4000-8000-0000000000a1";
const CLASS = "00000000-0000-4000-8000-0000000000d1";

beforeEach(() => {
  starts.fail = false;
  for (const k of Object.keys(tables)) delete tables[k];
  Object.assign(tables, {
    plan_grants: [{ user_id: KID, plan_id: "cohort", revoked_at: null }],
    users: [{ id: USER, clerk_id: KID, first_name: "Invented", last_name: "Kid", email: null }],
    cohorts: [{ id: CLASS, name: "Invented class", tier: "small_group", status: "active" }],
    cohort_members: [
      { cohort_id: CLASS, user_id: USER, joined_at: "2026-11-01T00:00:00Z", left_at: null },
    ],
  });
});

describe("a start that cannot be read", () => {
  it("is unknown in one word, never none", () => {
    expect(startStanding(undefined)).toBe("unknown");
    expect(startStanding(UNKNOWN_START)).toBe("unknown");
    expect(startStanding(NO_START)).toBe("none");
    expect(startStanding({ ...NO_START, inReview: true, reviewWhy: "report" })).toBe("review");
    expect(startStanding({ ...NO_START, inReview: true, reviewWhy: "placement" })).toBe("review");
    // a void with nothing in its place says so on the lists, as the person page does
    expect(startStanding({ ...NO_START, inReview: true, voided: true, reviewWhy: "voided" })).toBe(
      "voided"
    );
  });

  it("shows as unknown on the claims list", async () => {
    expect((await loadGuaranteed())[0]).toMatchObject({ start: "none" });
    starts.fail = true;
    expect((await loadGuaranteed())[0]).toMatchObject({ start: "unknown" });
  });

  it("shows as unknown on the class page", async () => {
    expect((await loadClass(CLASS))?.members[0]).toMatchObject({ start: "none" });
    starts.fail = true;
    expect((await loadClass(CLASS))?.members[0]).toMatchObject({ start: "unknown" });
  });
});

it("counts a student's classes on the class page from the day they joined, as their own page does", async () => {
  const day = (d: string) => `2026-${d}T23:00:00Z`;
  Object.assign(tables, {
    cohorts: [{ ...tables.cohorts[0], sat_date: "2026-12-05" }],
    users: [{ ...tables.users[0], email: "kid@example.com" }],
    cohort_members: [{ ...tables.cohort_members[0], joined_at: day("11-08") }],
    // Zoom's list, which they are on once: two before they joined, two after
    sessions: ["11-02", "11-04", "11-09", "11-11"].map((d, i) => ({
      id: `s${i}`,
      cohort_id: CLASS,
      scheduled_start: day(d),
      status: "completed",
      zoom_attended_emails: i === 2 ? ["kid@example.com"] : [],
    })),
    // a workshop after the SAT makes up nothing
    live_event_rsvps: [{ user_id: USER, event_id: "w1", joined_at: day("12-09") }],
    live_events: [{ id: "w1", kind: "workshop", starts_at: day("12-09"), cancelled_at: null }],
  });
  const page = await loadClass(CLASS, Date.parse(day("12-20")));
  expect(page?.members[0]).toMatchObject({ attended: 1, missed: 1, madeUp: 0 });
});
