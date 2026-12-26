import { describe, expect, it } from "vitest";
import { payAt, payMonths, payRows, type PaidSession, type Taught } from "./pay";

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

  it("leaves out what has not been held, and says a class and a missed session are not paid", () => {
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
      ["missed", null],
      ["none", null],
    ]);
  });

  it("groups by month, newest first, and counts no hours for a missed session", () => {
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
      ["December", 1],
      ["November", 1.5],
    ]);
  });
});
