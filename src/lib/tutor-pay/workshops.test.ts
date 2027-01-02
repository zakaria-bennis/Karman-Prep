// A workshop that was found held (attendance/rooms.ts) makes one pay record, and from there it is paid as a Private session is.
// Invented rows, and a made-up Stripe.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  transfer: vi.fn(async (_: { amount: number }) => "tr_1"),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "clerk-t1" }) }));
vi.mock("@/lib/tutor-portal/viewing", () => ({ viewingAs: async () => false }));
vi.mock("@/lib/mail/send", () => ({ sendMail: vi.fn(async () => true) }));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: vi.fn(async () => {}) }));
vi.mock("@/lib/integrations/stripe/connect", () => ({
  transferToConnectedAccount: h.transfer,
  createPayoutFromConnectedAccount: vi.fn(async () => "po_1"),
  fetchAccountStatus: vi.fn(),
}));

import { actionPayOut } from "@/app/tutor/_portal/payout-actions";
import { payRows, type PaidSession } from "@/lib/tutor-portal/pay";
import { loadTutorPay } from "./load";
import { ledUnpaid, payWorkshops, payWorkshopsHour, unpaidWorkshops } from "./workshops";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
/** An hour after the workshop below. */
const NOW = Date.parse("2027-02-08T01:00:00Z");
const event = (over: Row = {}): Row => ({
  id: "w1",
  kind: "workshop",
  title: "Reading for structure",
  host_user_id: "t1",
  starts_at: "2027-02-07T23:00:00Z",
  ends_at: "2027-02-08T00:15:00Z",
  cancelled_at: null,
  recording_url: null,
  ...over,
});
const person = (id: string, over: Row = {}): Row => ({
  id,
  clerk_id: `clerk-${id}`,
  role: "tutor",
  hourly_rate: 40,
  email: "t@example.invalid",
  stripe_connect_account_id: "acct_1",
  stripe_payouts_enabled: true,
  ...over,
});
const has = (over: Record<string, Row[]> = {}, options: MemoryOptions = {}) => {
  tables = {
    live_events: [event()],
    workshop_held: [],
    sessions: [],
    cohorts: [],
    bookings: [],
    class_attendance: [],
    users: [person("t1"), person("t2", { hourly_rate: 55 }), person("a1", { role: "admin" })],
    tutor_rate_changes: [],
    school_members: [],
    tutor_pay_settings: [{ id: true, needs_approval: true, classes_from: "2027-01-01T12:00:00Z" }],
    payout_requests: [],
    room_visits: [],
    room_outcomes: [],
    ...over,
  };
  h.client = memorySupabase(tables, options).client;
};
/** Found held, once, as it is planned at that moment, and paid as the hourly look does. */
const say = async () => {
  const [e] = tables.live_events;
  if (!tables.workshop_held.length)
    tables.workshop_held.push({
      event_id: e.id,
      led_by_user_id: e.host_user_id,
      starts_at: e.starts_at,
      ends_at: e.ends_at,
    });
  await payWorkshopsHour([e.id as string], NOW);
};
const records = () =>
  tables.sessions.map((s) => [s.workshop_id, s.tutor_id, s.tutor_hours, s.payout_amount]);
const why = async () =>
  (await unpaidWorkshops("2026-12-01T00:00:00Z", NOW)).map((w) => [w.id, w.why]);

beforeEach(() => {
  vi.clearAllMocks();
  has();
});

describe("a workshop that was held", () => {
  it("is paid once it is found, for its exact planned time at the usual rate", async () => {
    expect(await payWorkshops(undefined, NOW)).toBe(0);
    expect(await why()).toEqual([["w1", "Zoom hasn't shown it was held"]]);
    await say();
    expect(records()).toEqual([["w1", "t1", 1.25, 50]]);
    expect(tables.sessions[0]).toMatchObject({
      status: "completed",
      payout_status: "pending",
      scheduled_start: "2027-02-07T23:00:00Z",
      scheduled_end: "2027-02-08T00:15:00Z",
    });
    expect(await why()).toEqual([]);
  });

  it("is paid once, however often it is looked at, and at the same moment", async () => {
    await Promise.all([say(), say(), say(), payWorkshops(undefined, NOW)]);
    await payWorkshopsHour(undefined, NOW);
    expect(records()).toHaveLength(1);
  });

  it("with nobody to lead it says so, for the admin", async () => {
    has({ live_events: [event({ host_user_id: null })] });
    expect(await why()).toEqual([["w1", "Nobody was set to lead it"]]);
  });

  it("is paid to whoever led it when it was held, and not to one put in afterwards", async () => {
    tables.live_events[0].host_user_id = "t2";
    await say();
    // changed afterwards
    tables.live_events[0].host_user_id = "t1";
    await say();
    await payWorkshops(undefined, NOW);
    expect(records()).toEqual([["w1", "t2", 1.25, 68.75]]);
  });

  it("is paid to whoever led it even when its pay could only be made after a change, and for the time it had", async () => {
    has({}, { refuses: (_, table) => table === "sessions" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await say();
    expect(tables.sessions).toEqual([]);
    expect(await why()).toEqual([["w1", "In pay within the hour"]]);
    h.client = memorySupabase(tables).client;
    Object.assign(tables.live_events[0], {
      host_user_id: "t2",
      starts_at: "2027-02-08T00:00:00Z",
    });
    expect(await payWorkshopsHour(undefined, NOW)).toBe(1);
    expect(records()).toEqual([["w1", "t1", 1.25, 50]]);
  });

  it("keeps its time and its one pay when it is moved afterwards, or a recording is added", async () => {
    await say();
    Object.assign(tables.live_events[0], {
      starts_at: "2027-02-08T00:00:00Z",
      ends_at: "2027-02-08T00:30:00Z",
      recording_url: "https://example.invalid/r",
      title: "Reading",
    });
    await say();
    await payWorkshops(undefined, NOW);
    expect(records()).toEqual([["w1", "t1", 1.25, 50]]);
    expect(tables.sessions[0].scheduled_start).toBe("2027-02-07T23:00:00Z");
  });

  it("called off after it was held, before its pay was made, is not paid", async () => {
    has({
      live_events: [event({ cancelled_at: "2027-02-08T00:30:00Z" })],
      workshop_held: [
        {
          event_id: "w1",
          led_by_user_id: "t1",
          starts_at: "2027-02-07T23:00:00Z",
          ends_at: "2027-02-08T00:15:00Z",
        },
      ],
    });
    expect(await payWorkshops(undefined, NOW)).toBe(0);
    expect(await why()).toEqual([["w1", "Called off"]]);
  });

  it("led by an admin pays nothing, and says so", async () => {
    has({ live_events: [event({ host_user_id: "a1" })] });
    await say();
    expect(tables.sessions).toEqual([]);
    expect(await why()).toEqual([["w1", "Led by an admin"]]);
  });

  it("held before workshop pay began is never paid, found held or not", async () => {
    tables.tutor_pay_settings[0].classes_from = "2027-02-07T23:00:01Z";
    expect(await why()).toEqual([["w1", "Held before workshop pay began"]]);
    await say();
    expect(tables.sessions).toEqual([]);
    expect(await why()).toEqual([["w1", "Held before workshop pay began"]]);
  });

  it("waits for a rate, and goes by the rate of its own day", async () => {
    tables.users[0].hourly_rate = null;
    await say();
    expect(await why()).toEqual([["w1", "The tutor has no rate"]]);
    expect(await ledUnpaid("t1", NOW)).toMatchObject([
      { who: "Workshop: Reading for structure", classPay: "no_rate" },
    ]);
    tables.users[0].hourly_rate = 80;
    tables.tutor_rate_changes = [
      { tutor_user_id: "t1", was: 60, role_was: "tutor", changed_at: "2027-02-08T00:30:00Z" },
    ];
    expect(await payWorkshopsHour(undefined, NOW)).toBe(1);
    expect(records()).toEqual([["w1", "t1", 1.25, 75]]);
    expect(await ledUnpaid("t1", NOW)).toEqual([]);
  });

  it("pays nothing to somebody on a school's staff", async () => {
    tables.school_members = [{ user_id: "t1" }];
    await say();
    expect(tables.sessions).toEqual([]);
    expect(await why()).toEqual([["w1", "On a school's staff, so the site doesn't pay them"]]);
  });
});

describe("a workshop not in pay, on the tutor's Pay", () => {
  const rows = async () => payRows(await ledUnpaid("t1", NOW), [], 40, true, NOW);

  it("says where it stands until it is found held, and then its pay does", async () => {
    const says = async (now: number) =>
      payRows(await ledUnpaid("t1", now), [], 40, true, now).map((r) => [r.who, r.why]);
    const who = "Workshop: Reading for structure";
    expect(await says(NOW)).toEqual([[who, "Zoom's record isn't in yet"]]);
    const row = { id: "o1", session_id: null, event_id: "w1", student_user_id: null, why: null };
    tables.room_outcomes = [{ ...row, outcome: "unclear", settled_at: null }];
    expect(await says(NOW + 5 * 3_600_000)).toEqual([[who, "An admin is checking this"]]);
    Object.assign(tables.room_outcomes[0], { outcome: "not_held", settled_at: "x" });
    expect(await says(NOW + 5 * 3_600_000)).toEqual([[who, "Not held"]]);
    await say();
    expect(await rows()).toEqual([]);
  });

  it("is not on one that is not over, called off, before workshop pay, or led by somebody else", async () => {
    for (const over of [
      { ends_at: "2027-02-08T01:00:01Z" },
      { cancelled_at: "2027-02-06T00:00:00Z" },
      { starts_at: "2027-01-01T11:59:59Z" },
      { host_user_id: "t2" },
      { host_user_id: null },
      { kind: "office_hours" },
    ]) {
      has({ live_events: [event(over)] });
      expect(await rows(), JSON.stringify(over)).toEqual([]);
    }
  });

  it("says who to ask to somebody on a school's staff: the site doesn't pay them", async () => {
    tables.school_members = [{ user_id: "t1" }];
    const [row] = await rows();
    expect(row).toMatchObject({ why: "Ask an admin" });
  });

  it("comes back to nobody when the workshop changes hands after it was held", async () => {
    await say();
    tables.live_events[0].host_user_id = "t2";
    expect(await ledUnpaid("t2", NOW)).toEqual([]);
  });
});

describe("a workshop's pay", () => {
  it("stands in Money as a workshop, with its topic and its rate", async () => {
    await say();
    has({ ...tables, live_events: [...tables.live_events, event({ id: "w2", title: "Grammar" })] });
    const d = await loadTutorPay(NOW);
    expect(d.tutors.find((t) => t.id === "t1")?.sessions).toMatchObject([
      {
        kind: "workshop",
        who: "Workshop: Reading for structure",
        rate: 40,
        amount: 50,
        state: "ready",
      },
    ]);
    expect(d.unpaid).toMatchObject([{ id: "w2", name: "Workshop: Grammar" }]);
  });

  it("stands on the tutor's Pay with its topic, and goes out once it is approved", async () => {
    await say();
    const row = (at: string | null) =>
      payRows(
        [],
        [
          {
            ...tables.sessions[0],
            id: "s1",
            recap_email_sent: false,
            pay_approved_at: at,
            pay_held_at: null,
            workshop: { title: "Reading for structure" },
          } as unknown as PaidSession,
        ],
        40,
        true,
        NOW
      );
    expect(row(null)).toMatchObject([
      { who: "Workshop: Reading for structure", hours: 1.25, amount: 50, step: "waiting" },
    ]);
    expect(row("2027-02-08T00:40:00Z")).toMatchObject([{ step: "ready" }]);

    Object.assign(tables.sessions[0], {
      recap_email_sent: false,
      pay_approved_at: null,
      pay_held_at: null,
      payout_request_id: null,
    });
    await actionPayOut("standard");
    expect(h.transfer).not.toHaveBeenCalled();
    tables.sessions[0].pay_approved_at = "2027-02-08T00:40:00Z";
    expect(await actionPayOut("standard")).toMatchObject({ ok: true });
    await actionPayOut("standard");
    expect(h.transfer.mock.calls.map(([t]) => t.amount)).toEqual([50]);
  });
});
