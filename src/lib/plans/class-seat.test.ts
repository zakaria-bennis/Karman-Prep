// A class follows the Cohort purchase behind it: the student's portal, the parent's sessions and the calendar
// link show it while the seat stands, and a student placed with no purchase has it. Workshops give their link
// with a saved spot. Invented students (src/test/memory-student*.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MADE_UP } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  tables: {} as Record<string, Record<string, unknown>[]>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { loadCalendar } from "@/components/student-portal/calendar/load";
import { buildFeedForToken } from "@/lib/calendar-feed/server";
import { sessionsFor } from "@/lib/parent/server";
import { untypedAdmin } from "@/lib/school/db";
import { loadPortalData } from "@/lib/portal/load";
import { studentContextFor } from "@/lib/student/context";
import { loadStudentHomework } from "@/lib/student/homework";
import { studentPlan } from "@/lib/student/plan-gate";
import { classSeatOpen, closedClassSeats, cohortPaused } from "./class-seat";

const now = Date.now();
const iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
const ME = MADE_UP.clerkId;
const TOKEN = "S".repeat(43);

type Grant = Parameters<typeof classSeatOpen>[0][number];
const bought = (revokedAt: string | null): Grant => ({
  planId: "cohort",
  source: "purchase",
  expiresAt: null,
  revokedAt,
});
const gift = (expiresAt: string | null): Grant => ({
  planId: "cohort",
  source: "admin",
  expiresAt,
  revokedAt: null,
});
const row = (g: Grant, n: number) => ({
  id: `g${n}`,
  user_id: ME,
  plan_id: g.planId,
  source: g.source,
  source_ref: `ref${n}`,
  sponsor_user_id: null,
  starts_at: iso(-900),
  expires_at: g.expiresAt,
  revoked_at: g.revokedAt,
  created_at: iso(-900),
});
const OFF = iso(-24);

describe("the seat behind a class", () => {
  it.each<[string, Grant[], boolean]>([
    ["no purchase on record", [], true],
    ["another plan taken back", [{ ...bought(OFF), planId: "private-10" }], true],
    ["a standing purchase", [bought(null)], true],
    ["a purchase taken back or paused", [bought(OFF)], false],
    ["two purchases, one standing", [bought(OFF), bought(null)], true],
    ["a purchase taken back, then given by an admin", [bought(OFF), gift(null)], true],
    ["the same, once the gift has ended", [bought(OFF), gift(OFF)], false],
  ])("%s", (_, grants, open) => {
    expect(classSeatOpen(grants, new Date(now))).toBe(open);
  });
});

/** The class's student with one booked 1:1, the class on their own bookings too, and two workshops. */
function open(grants: Grant[], fails?: (table: string) => boolean) {
  const base = taughtStudent("cohort", now);
  const tutor = base.tutor_assignments[0].tutor_user_id;
  const classId = base.cohorts[0].id;
  const slot = {
    student_id: MADE_UP.userId,
    tutor_id: tutor,
    scheduled_start: iso(5),
    scheduled_end: iso(6),
    status: "scheduled",
    reschedule_count: 0,
    session_id: null,
  };
  const workshop = {
    kind: "workshop",
    title: "Mental math",
    host_user_id: null,
    starts_at: iso(48),
    ends_at: iso(49),
    cancelled_at: null,
  };
  state.tables = {
    ...base,
    cohorts: [{ id: classId, name: "Class", sat_date: "2027-03-06", tutor_user_id: "class-tutor" }],
    tutor_assignments: [],
    tutor_homework: [
      { ...base.tutor_homework[0], id: "of-class", assigned_by_user_id: "class-tutor" },
      { ...base.tutor_homework[0], id: "of-tutor" },
    ],
    plan_grants: grants.map(row),
    bookings: [
      { ...slot, id: "own", plan_tier: "private", zoom_join_url: "https://zoom.us/j/1" },
      { ...slot, id: "pushed", plan_tier: "small_group", zoom_join_url: "https://zoom.us/j/2" },
    ],
    live_events: [
      { ...workshop, id: "w1", join_url: "https://zoom.example/w1" },
      { ...workshop, id: "w2", join_url: "https://zoom.example/w2" },
    ],
    live_event_rsvps: [{ event_id: "w1", user_id: MADE_UP.userId }],
    calendar_feed_tokens: [{ token: TOKEN, user_id: MADE_UP.userId }],
  };
  state.db = memorySupabase(state.tables, { fails });
}
const calendar = () =>
  loadCalendar({ clerkId: ME, userId: MADE_UP.userId, plan: studentPlan("pro") }, now);
const parents = async () => {
  const child = { id: MADE_UP.userId, clerkId: ME, firstName: "Ada", name: "Ada" };
  const { upcoming, past } = await sessionsFor(untypedAdmin(), child, new Date(now));
  return [...upcoming, ...past].map((s) => s.id);
};
const homework = async () =>
  (await loadStudentHomework({ userId: MADE_UP.userId, clerkId: ME }, { nowMs: now })).items.map(
    (i) => i.key
  );
const COHORT_POST = /^cohort:/;

it("a class the student was absent from is missed for them, whatever the class's own status", async () => {
  open([]);
  const [own] = state.tables.sessions;
  const held = { ...own, status: "completed", scheduled_start: iso(-3), scheduled_end: iso(-2) };
  state.tables.sessions = [
    { ...held, id: "absent" },
    { ...held, id: "there" },
    { ...held, id: "unmarked" },
  ];
  state.tables.class_attendance = [
    { session_id: "absent", student_user_id: MADE_UP.userId, present: false },
    { session_id: "there", student_user_id: MADE_UP.userId, present: true },
    { session_id: "unmarked", student_user_id: "someone else", present: false },
  ];
  state.db = memorySupabase(state.tables);
  const child = { id: MADE_UP.userId, clerkId: ME, firstName: "Ada", name: "Ada" };
  const { past } = await sessionsFor(untypedAdmin(), child, new Date(now));
  const status = Object.fromEntries(past.map((s) => [s.id, s.status]));
  expect(status).toMatchObject({ absent: "no_show", there: "completed", unmarked: "completed" });
});

it("a class counts for a student only while they were in it, and the one they moved from stays theirs", async () => {
  open([]);
  const [seat] = state.tables.cohort_members;
  const [own] = state.tables.sessions;
  const held = (id: string, cohort_id: string, daysAgo: number) => ({
    ...{ ...own, id, cohort_id, status: "completed" },
    scheduled_start: iso(-24 * daysAgo),
    scheduled_end: iso(-24 * daysAgo + 1),
  });
  // two weeks in A, then B from six days ago; B began long before
  state.tables.cohort_members = [
    { ...seat, cohort_id: "A", joined_at: iso(-24 * 20), left_at: iso(-24 * 6) },
    { ...seat, cohort_id: "B", joined_at: iso(-24 * 6), left_at: null },
  ];
  state.tables.sessions = [
    ...[held("A before", "A", 22), held("A missed", "A", 15), held("A after", "A", 2)],
    ...[held("B before", "B", 15), held("B marked", "B", 8), held("B theirs", "B", 3)],
  ];
  // placed again in a class they had left: only the later day is kept, but the mark is theirs
  state.tables.class_attendance = [
    { session_id: "A missed", student_user_id: MADE_UP.userId, present: false },
    { session_id: "B marked", student_user_id: MADE_UP.userId, present: true },
  ];
  state.db = memorySupabase(state.tables);
  const child = { id: MADE_UP.userId, clerkId: ME, firstName: "Ada", name: "Ada" };
  const { past } = await sessionsFor(untypedAdmin(), child, new Date(now));
  const classes = past.filter((s) => s.kind === "Cohort class").map((s) => [s.id, s.status]);
  expect(classes).toEqual([
    ["B theirs", "completed"],
    ["B marked", "completed"],
    ["A missed", "no_show"],
  ]);
});

it("a session canceled too late is told to the parent beside the past ones; one that kept its hour is not", async () => {
  open([]);
  const [own] = state.tables.bookings;
  const off = { ...own, status: "cancelled" };
  state.tables.bookings = [
    { ...off, id: "used", credit_forfeited: true },
    { ...off, id: "kept", credit_forfeited: false },
  ];
  state.db = memorySupabase(state.tables);
  const child = { id: MADE_UP.userId, clerkId: ME, firstName: "Ada", name: "Ada" };
  const { lost, past, upcoming } = await sessionsFor(untypedAdmin(), child, new Date(now));
  expect(lost.map((s) => s.id)).toEqual(["used"]);
  const shown = [...past, ...upcoming].map((s) => s.id);
  expect(shown).not.toContain("used");
  expect(shown).not.toContain("kept");
});

it("a class missed and made up at a workshop says so, and still reads as missed", async () => {
  open([]);
  const [own] = state.tables.sessions;
  state.tables.sessions = [
    { ...own, id: "gone", status: "completed", scheduled_start: iso(-90), scheduled_end: iso(-89) },
  ];
  state.tables.class_attendance = [
    { session_id: "gone", student_user_id: MADE_UP.userId, present: false },
  ];
  state.tables.live_events = [
    { id: "w", kind: "workshop", starts_at: iso(-20), ends_at: iso(-19), cancelled_at: null },
  ];
  state.tables.live_event_rsvps = [{ event_id: "w", user_id: MADE_UP.userId, joined_at: iso(-20) }];
  state.db = memorySupabase(state.tables);
  const child = { id: MADE_UP.userId, clerkId: ME, firstName: "Ada", name: "Ada" };
  const { past } = await sessionsFor(untypedAdmin(), child, new Date(now));
  expect(past).toMatchObject([{ id: "gone", status: "no_show", madeUp: true }]);
});

it("a purchase that is off is paused, until its seat is cancelled: then it was refunded", async () => {
  open([bought(null)]);
  expect(await cohortPaused(ME)).toBe(false);
  open([]);
  expect(await cohortPaused(ME)).toBe(false);
  open([bought(OFF)]);
  expect(await cohortPaused(ME)).toBe(true);
  open([{ ...bought(OFF) }]);
  state.tables.plan_grants[0].source_ref = "refunded";
  state.tables.seat_reservations = [
    { stripe_checkout_session_id: "refunded", status: "cancelled", updated_at: OFF },
  ];
  state.db = memorySupabase(state.tables);
  expect(await cohortPaused(ME)).toBe(false);
});

describe("what a class student and their parent are shown", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));

  it.each<[string, Grant[]]>([
    ["with a standing purchase", [bought(null)]],
    ["placed with no purchase", []],
    ["with one good purchase of two", [bought(OFF), bought(null)]],
  ])("%s, the class is there", async (_, grants) => {
    open(grants);
    expect((await calendar()).booked.filter((b) => b.kind === "cohort")).toHaveLength(1);
    expect((await parents()).length).toBe(4);
    expect((await homework()).some((k) => COHORT_POST.test(k))).toBe(true);
    expect(await homework()).toContain("tutor:of-class");
    expect((await studentContextFor(ME))!.hasChat).toBe(true);
    expect(await buildFeedForToken(TOKEN, "https://k.test")).toContain("zoom.us/j/2");
    expect(await closedClassSeats([ME])).toEqual(new Set());
  });

  it("while the purchase is paused or taken back, only what is their own is", async () => {
    open([bought(OFF)]);
    expect((await calendar()).booked.map((b) => b.id)).toEqual(["own"]);
    expect(await parents()).toEqual(["own"]);
    const work = await homework();
    expect(work.some((k) => COHORT_POST.test(k))).toBe(false);
    expect(work).not.toContain("tutor:of-class");
    expect(work).toContain("tutor:of-tutor");
    expect((await studentContextFor(ME))!.hasChat).toBe(false);
    const feed = (await buildFeedForToken(TOKEN, "https://k.test"))!;
    expect(feed).toContain("zoom.us/j/1");
    expect(feed).not.toContain("zoom.us/j/2");
    expect(feed).not.toContain("Read the guide");
    expect(await closedClassSeats([ME, "someone"])).toEqual(new Set([ME]));
  });

  it("a seat that cannot be read is told as not loaded", async () => {
    open([bought(null)], (table) => table === "plan_grants");
    expect((await calendar()).unread.booked).toBe(true);
    await expect(parents()).rejects.toThrow();
    const read = await loadStudentHomework({ userId: MADE_UP.userId, clerkId: ME });
    expect(read.failed).toBe(true);
  });

  describe("the menu of a student placed in a class", () => {
    /** The class's student with no subscription (Free) or their own Pro, beside these grants. */
    const placed = async (plan: "free" | "pro" | "cohort", grants: Grant[] = []) => {
      open(grants);
      const tables = state.tables;
      tables.subscriptions =
        plan !== "pro"
          ? []
          : [
              {
                id: "s1",
                user_id: ME,
                plan_id: "pro",
                status: "active",
                current_period_end: iso(400),
                created_at: iso(-400),
                trial_end: null,
                stripe_subscription_id: "sub_invented",
              },
            ];
      const ctx = (await studentContextFor(ME))!;
      expect(ctx.plan.id).toBe(plan);
      return { ctx, data: await loadPortalData(ctx, undefined, { sittings: "none" }) };
    };

    it("on Free: their class and its sessions, and no workshop or other session", async () => {
      const { ctx, data } = await placed("free");
      expect(ctx.placedInClass).toBe(true);
      expect(data).toMatchObject({ plan: "practice", planId: "free", inClass: true });
      const links = data.homework?.classes.map((c) => c.joinUrl);
      expect(links).toEqual(
        expect.arrayContaining(["https://zoom.us/j/2", "https://example.com/class"])
      );
      expect(links).not.toContain("https://zoom.us/j/1");
      expect(data.workshops).toEqual([]);
      // the plan's own limits stand
      expect(ctx.plan).toEqual(studentPlan("free"));
    });

    it("on Pro: the class beside what Pro has", async () => {
      const { data } = await placed("pro");
      expect(data).toMatchObject({ plan: "practice", planId: "pro", inClass: true });
      expect(data.workshops).toHaveLength(2);
    });

    it("in two classes: one menu, and the sessions of both", async () => {
      open([]);
      const [seat] = state.tables.cohort_members;
      const [, session] = state.tables.sessions; // the one to come
      state.tables.subscriptions = [];
      state.tables.cohorts.push({ ...state.tables.cohorts[0], id: "second" });
      state.tables.cohort_members.push({ ...seat, cohort_id: "second" });
      state.tables.sessions.push({ ...session, id: "of-second", cohort_id: "second" });
      const ctx = (await studentContextFor(ME))!;
      expect(ctx.placedInClass).toBe(true);
      const { booked } = await loadCalendar(ctx, now);
      expect(booked.filter((b) => b.kind === "cohort")).toHaveLength(2);
    });

    it.each<["free" | "pro", string, Grant[]]>([
      ["free", "refunded", [bought(OFF)]],
      ["pro", "refunded", [bought(OFF)]],
      ["free", "refunded, then given a Cohort that has ended", [bought(OFF), gift(OFF)]],
    ])("on %s, %s: nothing new", async (plan, _, grants) => {
      const { ctx, data } = await placed(plan, grants);
      expect(ctx.placedInClass).toBeUndefined();
      expect(data.inClass).toBeUndefined();
      const links = data.homework?.classes.map((c) => c.joinUrl) ?? [];
      expect(links).not.toContain("https://zoom.us/j/2");
      expect(links).not.toContain("https://example.com/class");
    });

    describe("the chat with the class's tutor", () => {
      let n = 0;
      const chatOf = async (
        plan: "free" | "pro" | "cohort",
        grants: Grant[],
        refunded: boolean
      ) => {
        await placed(plan, grants);
        // what was learned of a purchase is kept a minute, so each case has its own
        const ref = `ref-chat-${n++}`;
        if (grants[0]) state.tables.plan_grants[0].source_ref = ref;
        // the refund cancelled the first purchase's reservation
        state.tables.seat_reservations = refunded
          ? [{ id: "s", stripe_checkout_session_id: ref, status: "cancelled", updated_at: OFF }]
          : [];
        const read = async () => {
          const ctx = (await studentContextFor(ME))!;
          const data = await loadPortalData(ctx, undefined, { sittings: "none" });
          expect(data.refundedChat).toBe(ctx.refundedChat);
          return ctx.refundedChat;
        };
        return read;
      };
      it.each<["free" | "pro" | "cohort", string, Grant[], boolean, string | undefined]>([
        ["free", "refunded", [bought(OFF)], true, "closed"],
        ["pro", "refunded", [bought(OFF)], true, "closed"],
        ["free", "paused", [bought(OFF)], false, undefined],
        ["free", "placed with no purchase", [], false, undefined],
        ["cohort", "paying", [bought(null)], false, undefined],
        ["cohort", "refunded, then paying again", [bought(OFF), bought(null)], true, undefined],
      ])("on %s, %s", async (plan, _, grants, refunded, chat) => {
        const read = await chatOf(plan, grants, refunded);
        expect(await read()).toBe(chat);
      });

      it("refunded, then placed again: open, with a way to it", async () => {
        const read = await chatOf("free", [bought(OFF)], true);
        state.tables.cohort_members[0].joined_at = iso(-1);
        expect(await read()).toBe("open");
        // and closed once they are out of the class
        state.tables.cohort_members[0].left_at = iso(-0.5);
        expect(await read()).toBe("closed");
      });

      it("refunded, with a tutor of their own: nothing says it closed", async () => {
        const read = await chatOf("free", [bought(OFF)], true);
        state.tables.tutor_assignments = [
          { id: "a", student_user_id: MADE_UP.userId, tutor_user_id: "own", ended_at: null },
        ];
        expect(await read()).toBeUndefined();
      });
    });

    it("a paying Cohort student keeps the Cohort's own menu", async () => {
      open([bought(null)]);
      expect((await studentContextFor(ME))!.placedInClass).toBeUndefined();
    });
  });

  it("a workshop's link comes with a saved spot", async () => {
    open([]);
    expect((await calendar()).workshops.map((w) => [w.saved, w.joinUrl])).toEqual([
      [true, "/api/workshops/w1/join"],
      [false, null],
    ]);
    open([], (table) => table === "live_event_rsvps");
    expect((await calendar()).workshops.map((w) => w.joinUrl)).toEqual([null, null]);
  });
});
