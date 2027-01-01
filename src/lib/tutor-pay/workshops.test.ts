// A workshop that somebody said was held makes one pay record, and from there it is paid as a Private session is.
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
import { ledUnpaid, payWorkshops, payWorkshopsHour, sayHeld, unpaidWorkshops } from "./workshops";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
/** An hour after the workshop below. */
const NOW = Date.parse("2027-02-08T01:00:00Z");
const HOST = { userId: "t1", role: "tutor" };
const FOUNDER = { userId: "a1", role: "admin" };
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
    ...over,
  };
  h.client = memorySupabase(tables, options).client;
};
const say = (by = HOST, id = "w1", now = NOW) => sayHeld(by, id, now);
const records = () =>
  tables.sessions.map((s) => [s.workshop_id, s.tutor_id, s.tutor_hours, s.payout_amount]);
const why = async () =>
  (await unpaidWorkshops("2026-12-01T00:00:00Z", NOW)).map((w) => [w.id, w.why]);

beforeEach(() => {
  vi.clearAllMocks();
  has();
});

describe("a workshop that was held", () => {
  it("is paid once it is said, for its exact planned time at the usual rate", async () => {
    expect(await payWorkshops(undefined, NOW)).toBe(0);
    expect(await why()).toEqual([["w1", "Nobody said it was held"]]);
    expect(await say()).toBeNull();
    expect(records()).toEqual([["w1", "t1", 1.25, 50]]);
    expect(tables.sessions[0]).toMatchObject({
      status: "completed",
      payout_status: "pending",
      scheduled_start: "2027-02-07T23:00:00Z",
      scheduled_end: "2027-02-08T00:15:00Z",
    });
    expect(tables.workshop_held[0]).toMatchObject({ held_by_user_id: "t1", led_by_user_id: "t1" });
    expect(await why()).toEqual([]);
  });

  it("is paid once, however often and by however many it is said at the same moment", async () => {
    const said = await Promise.all([say(), say(), say(FOUNDER), payWorkshops(undefined, NOW)]);
    expect(said.slice(0, 3)).toEqual([null, null, null]);
    await say();
    await payWorkshopsHour(undefined, NOW);
    expect(tables.workshop_held).toHaveLength(1);
    expect(records()).toHaveLength(1);
  });

  it("is said only by whoever leads it or an admin, and only once it is over and not called off", async () => {
    expect(await say({ userId: "t2", role: "tutor" })).toBe("That workshop is not yours.");
    expect(await say(HOST, "w9")).toBe("That workshop is not yours.");
    expect(await say(HOST, "w1", Date.parse("2027-02-08T00:14:00Z"))).toMatch(/not over yet/);
    has({ live_events: [event({ cancelled_at: "2027-02-06T00:00:00Z" })] });
    expect(await say()).toMatch(/called off/);
    has({ live_events: [event({ kind: "office_hours" })] });
    expect(await say()).toBe("That workshop is not yours.");
    has({ live_events: [event({ host_user_id: null })] });
    expect(await say(FOUNDER)).toBe("Choose who led it first.");
    expect(await why()).toEqual([["w1", "Nobody was set to lead it"]]);
    expect(tables.workshop_held).toEqual([]);
    expect(tables.sessions).toEqual([]);
  });

  it("is paid to whoever led it when it was said, and not to one put in afterwards", async () => {
    // changed before it is said: the new one leads it
    tables.live_events[0].host_user_id = "t2";
    expect(await say()).toBe("That workshop is not yours.");
    expect(await say(FOUNDER)).toBeNull();
    expect(tables.workshop_held[0]).toMatchObject({ held_by_user_id: "a1", led_by_user_id: "t2" });
    // changed afterwards
    tables.live_events[0].host_user_id = "t1";
    expect(await say()).toBeNull();
    await payWorkshops(undefined, NOW);
    expect(records()).toEqual([["w1", "t2", 1.25, 68.75]]);
  });

  it("is paid to whoever led it even when its pay could only be made after a change, and for the time it had", async () => {
    has({}, { refuses: (_, table) => table === "sessions" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await say()).toBeNull();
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

  it("called off after it was said, before its pay was made, is not paid", async () => {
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
    expect(await say(FOUNDER)).toBeNull();
    expect(tables.sessions).toEqual([]);
    expect(await why()).toEqual([["w1", "Led by an admin"]]);
  });

  it("held before workshop pay began is never paid, said or not", async () => {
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

it("nothing anyone can reach says a workshop was held yet", async () => {
  const { execSync } = await import("node:child_process");
  const users = execSync("grep -rlE 'tutor-pay/workshops\"' src --include=*.ts --include=*.tsx")
    .toString()
    .trim()
    .split("\n")
    .sort();
  expect(users).toEqual(["src/lib/tutor-portal/load.ts", "src/lib/tutor-portal/zoom-hour.ts"]);
});
