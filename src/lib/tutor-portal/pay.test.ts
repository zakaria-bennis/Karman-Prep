import { describe, expect, it } from "vitest";
import { payAt, payMonths, payRows, taughtClasses, type PaidSession, type Taught } from "./pay";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const taught = (o: Partial<Taught>): Taught => ({
  id: "b1",
  kind: "private",
  sessionId: null,
  who: "Ana",
  start: "2026-12-15T20:00:00Z",
  end: "2026-12-15T21:00:00Z",
  minutes: 60,
  status: "completed",
  noteSent: false,
  ...o,
});
const record = (o: Partial<PaidSession>): PaidSession => ({
  id: "s1",
  status: "completed",
  scheduled_start: "2026-12-15T20:00:00Z",
  duration_minutes: 60,
  tutor_hours: 1,
  payout_amount: 40,
  recap_email_sent: true,
  payout_status: "pending",
  pay_approved_at: null,
  pay_held_at: null,
  ...o,
});

describe("a tutor's pay, session by session", () => {
  it("asks for the status first: that is what makes a session's pay", () => {
    const [row] = payRows([taught({})], [], 40, true, NOW);
    expect(row).toMatchObject({ step: "status", bookingId: "b1", amount: 40, who: "Ana" });
  });

  it("waits for approval, unless the admin turned approval off", () => {
    const t = [taught({ sessionId: "s1", noteSent: true })];
    expect(payRows(t, [record({})], 40, true, NOW)[0]).toMatchObject({
      step: "waiting",
      who: "Ana",
    });
    expect(payRows(t, [record({})], 40, false, NOW)[0].step).toBe("ready");
    expect(payRows(t, [record({ pay_held_at: "2026-12-16" })], 40, false, NOW)[0].step).toBe(
      "held"
    );
    expect(payRows(t, [record({ payout_status: "requested" })], 40, true, NOW)[0].step).toBe(
      "sending"
    );
    expect(payRows(t, [record({ payout_status: "paid" })], 40, true, NOW)[0].step).toBe("paid");
    // the bank refused it: the money waits in Stripe, and is not on its way
    expect(payRows(t, [record({ payout_status: "approved" })], 40, true, NOW)[0].step).toBe(
      "stopped"
    );
    // unless Stripe never said, or the payouts couldn't be read: then nothing says it didn't arrive
    const at = record({ payout_status: "approved", payout_request_id: "r1" });
    const step = (state: "sending" | "stopped") =>
      payRows(t, [at], 40, true, NOW, [{ id: "r1", state }])[0].step;
    expect(step("sending")).toBe("sending");
    expect(step("stopped")).toBe("stopped");
    expect(payRows(t, [at], 40, true, NOW, null)[0].step).toBe("sending");
  });

  it("a Private session's pay waits for Zoom's record, and says so", () => {
    const held = record({ pay_held_at: "2026-12-16", pay_held_for: "attendance" });
    const row = (status: string) =>
      payRows([taught({ sessionId: "s1", noteSent: true, status })], [held], 40, false, NOW)[0];
    expect(row("scheduled")).toMatchObject({
      ...{ step: "waiting", why: "Zoom's record isn't in yet" },
      // no sum counts it
      amount: null,
    });
    expect(row("unclear")).toMatchObject({ step: "held", why: "An admin is checking this" });
    expect(row("not_held")).toMatchObject({ step: "held", why: "Not held" });
  });

  it("counts a session once, however many students sat in it", () => {
    const t = [
      taught({ sessionId: "s1", noteSent: true }),
      taught({ id: "b2", who: "Ben", sessionId: "s1", noteSent: true }),
    ];
    const rows = payRows(t, [record({ pay_approved_at: "2026-12-16" })], 40, true, NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0].who).toBe("Ana and Ben");
    expect(payAt(rows, "ready")).toBe(40);
  });

  it("leaves out what has not been held, and gives a class without pay no amount", () => {
    const rows = payRows(
      [
        taught({ id: "later", start: "2026-12-22T20:00:00Z", end: "2026-12-22T21:00:00Z" }),
        taught({ id: "gone", status: "cancelled" }),
        taught({ id: "missed", status: "no_show" }),
        taught({ id: "class", kind: "class", who: "January" }),
      ],
      [],
      40,
      true,
      NOW
    );
    expect(rows.map((r) => [r.step, r.amount])).toEqual([
      ["none", null],
      ["none", null],
    ]);
  });

  it("says why a session is not in pay", () => {
    const why = (over: object) => payRows([taught(over)], [], 40, true, NOW)[0].why;
    const aClass = (classPay: Taught["classPay"]) => why({ kind: "class", classPay });
    const stands = (stand: Taught["stand"]) => why({ kind: "class", classPay: "unmarked", stand });
    expect(stands("waiting")).toBe("Zoom's record isn't in yet");
    expect(stands("checking")).toBe("An admin is checking this");
    expect(stands("not_held")).toBe("Not held");
    expect(stands("unknown")).toBe("Not in pay yet");
    expect(aClass("unmarked")).toBe("Not in pay yet");
    expect(aClass("no_rate")).toBe("No rate yet, ask an admin");
    expect(aClass("before")).toBe("Held before class pay began");
    expect(aClass("unread")).toBe("Not in pay yet");
    // marked and over: the hourly job makes it, and after that something is wrong
    const end = new Date(NOW - 30 * 60_000).toISOString();
    expect(why({ kind: "class", classPay: "pay", end })).toBe("In pay within the hour");
    expect(aClass("pay")).toBe("No pay record, ask an admin");
    expect(why({ noteSent: true })).toBe("No pay record, ask an admin");
    expect(why({ status: "not_held" })).toBe("Not held");
    // a missed one is paid once its record is made, and one still owed a status says so
    expect(why({ status: "no_show" })).toBeUndefined();
    expect(why({})).toBeUndefined();
  });

  it("pays a missed session in full, with no status asked for", () => {
    const t = [taught({ sessionId: "s1", status: "no_show" })];
    const missed = record({ status: "no_show", recap_email_sent: false });
    expect(payRows(t, [missed], 40, true, NOW)).toEqual([
      expect.objectContaining({ step: "waiting", amount: 40, missed: true, bookingId: null }),
    ]);
    const ready = payRows(t, [missed], 40, false, NOW);
    expect(payAt(ready, "ready")).toBe(40);
  });

  it("shows a class with its pay under its own name, whoever has the class now", () => {
    const paid = record({ id: "k", recap_email_sent: false, cohort: { name: "March" } });
    expect(payRows([], [paid], 40, true, NOW)).toEqual([
      expect.objectContaining({ who: "March", step: "waiting", amount: 40, hours: 1 }),
    ]);
    // ready once approved, as Pay out sends it, and never listed twice
    const mine = [taught({ id: "k", kind: "class", sessionId: "k", classPay: "pay" })];
    const ready = payRows(mine, [{ ...paid, pay_approved_at: "2026-12-16" }], 40, true, NOW);
    expect(ready.map((r) => [r.step, r.amount])).toEqual([["ready", 40]]);
  });

  it("lists the classes this tutor taught, and not one another tutor did", () => {
    const at = (id: string, over: object = {}) => ({
      id,
      cohort_id: "c",
      tutor_id: "me",
      scheduled_start: "2026-12-15T20:00:00Z",
      scheduled_end: "2026-12-15T21:00:00Z",
      duration_minutes: 60,
      status: "scheduled",
      ...over,
    });
    const by = {
      tutorId: "me",
      role: "tutor",
      school: false as boolean | null,
      rate: 40,
      from: "2026-12-01T00:00:00Z",
      now: NOW,
    };
    const classes = [
      { id: "c", name: "March", tier: "small_group" },
      { id: "g", name: "Weekly", tier: "group" },
    ];
    const days = [at("a"), at("b"), at("x", { tutor_id: "other" }), at("w", { cohort_id: "g" })];
    const of = (marked: Set<string> | null) =>
      taughtClasses(days, classes, marked, by).map((t) => [t.id, t.who, t.classPay]);
    expect(of(new Set(["a"]))).toEqual([
      ["a", "March", "pay"],
      ["b", "March", "unmarked"],
      ["w", "Weekly", "not_ours"],
    ]);
    expect(of(null)[0][2]).toBe("unread");
    by.school = true;
    expect(of(new Set(["a"]))[0][2]).toBe("school");
    by.school = null;
    expect(of(new Set(["a"]))[0][2]).toBe("unread");
  });

  it("groups by month, newest first, and counts a missed session's hours", () => {
    const rows = payRows(
      [
        taught({ id: "a" }),
        taught({ id: "b", status: "no_show" }),
        taught({
          id: "c",
          start: "2026-11-10T20:00:00Z",
          end: "2026-11-10T21:30:00Z",
          minutes: 90,
        }),
      ],
      [],
      40,
      true,
      NOW
    );
    expect(payMonths(rows).map((m) => [m.name, m.hours])).toEqual([
      ["December", 2],
      ["November", 1.5],
    ]);
  });
});
