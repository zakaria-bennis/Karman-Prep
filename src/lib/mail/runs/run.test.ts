// The run that sends what is due (run.ts): who it writes to, how many at once, and when it goes on.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { Mail } from "../mail";
import type { MailId } from "../switches";
import { DAY, newPeople, type Due, type DueLater, type Reader } from "./kit";

type Rows = Record<string, unknown>[];
const t = vi.hoisted(() => ({
  db: null as unknown as { client: unknown; stats: { byTable: Record<string, number> } },
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => t.db.client }));
vi.mock("../send", () => ({ sendMail: t.send }));

import { runMails } from "./run";

const NOON = new Date("2026-12-23T12:00:00Z");
const ON = "2026-12-01T00:00:00Z";
const mail: Mail = { subject: "S", peek: "P", title: "T", body: ["B"] };
const due = (about: string, userId: string, more: Partial<Due> = {}): Due => ({
  about,
  userId,
  to: `${userId}@example.com`,
  mail,
  ...more,
});
const crowd = (n: number, about = "account") =>
  Array.from({ length: n }, (_, i) => due(about, `u${i}`));
const reader = (all: Due[]): Reader => vi.fn(async () => all);
const later = (about: string, userId: string, write: DueLater["write"]): DueLater => ({
  about,
  userId,
  to: `${userId}@example.com`,
  write,
});

let log: Rows;
function database(on: Partial<Record<MailId, string>>, more: Record<string, Rows> = {}) {
  log = more.mail_log ??= [];
  t.db = memorySupabase({
    mail_switches: Object.entries(on).map(([m, changed_at]) => ({
      mail: m,
      is_on: true,
      changed_at,
    })),
    mail_stops: [],
    users: [],
    ...more,
  }) as unknown as typeof t.db;
}
/** One run from start to end, the waits between two sends included. */
async function go(at: Date, readers: Parameters<typeof runMails>[1]) {
  vi.setSystemTime(at);
  const run = runMails(at, readers);
  await vi.advanceTimersByTimeAsync(30_000);
  return run;
}
const sentTo = () => t.send.mock.calls.map(([to]) => String(to).split("@")[0]);

beforeEach(() => {
  vi.useFakeTimers();
  t.send.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

it("reads only for the emails that are on, never from before their switch or a day ago", async () => {
  database({ "student/week": ON, "student/homework": "2026-12-23T11:00:00Z" });
  const [week, homework, off] = [reader([due("sunday:1", "u1")]), reader([]), reader([])];
  const readers = { "student/week": week, "student/homework": homework, "student/skill-up": off };
  expect(await go(NOON, readers)).toEqual({ sent: 1, failed: 0 });
  const since = (r: Reader) => vi.mocked(r).mock.calls[0][0].since;
  expect(since(week)).toBe("2026-12-22T12:00:00.000Z");
  expect(since(homework)).toBe("2026-12-23T11:00:00.000Z");
  expect(off).not.toHaveBeenCalled();
});

it("goes on after one that cannot be read", async () => {
  database({ "student/week": ON, "student/homework": ON });
  const readers = {
    "student/week": async () => Promise.reject(new Error("read")),
    "student/homework": reader([due("x", "u1")]),
  };
  expect(await go(NOON, readers)).toEqual({ sent: 1, failed: 1 });
});

it("sends nothing when the switches cannot be read", async () => {
  t.db = memorySupabase({}, { fails: () => true }) as unknown as typeof t.db;
  expect(await go(NOON, { "student/week": reader(crowd(1)) })).toEqual({ sent: 0, failed: 0 });
});

it("reaches the newest sign-ups however many of the day's were already written to", async () => {
  const written = crowd(1_500).map((d) => ({ key: `student/welcome-free:account:${d.userId}` }));
  database({ "student/welcome-free": ON }, { mail_log: written });
  const readers = { "student/welcome-free": reader(crowd(1_510)) };
  expect(await go(NOON, readers)).toEqual({ sent: 10, failed: 0 });
  expect(sentTo().sort()).toEqual(Array.from({ length: 10 }, (_, i) => `u${1_500 + i}`).sort());
  // the old ones cost a read for a hundred, not one or two each
  expect(t.db.stats.byTable.mail_log).toBeLessThan(50);
});

it("sends in turns, so a rush of one email never holds up another", async () => {
  database({ "student/welcome-free": ON, "student/sat-eve": ON });
  await go(NOON, {
    "student/welcome-free": reader(crowd(1_000)),
    "student/sat-eve": reader([due("sat:2026-12-24", "maya")]),
  });
  expect(sentTo().slice(0, 2)).toContain("maya");
});

it("goes on two minutes after a run that stopped at its most, until everyone has theirs", async () => {
  database({ "student/welcome-free": ON });
  const readers = { "student/welcome-free": reader(crowd(250)) };
  const at = (minute: number) => new Date(NOON.getTime() + minute * 60_000);
  expect((await go(at(4), readers)).sent).toBe(0);
  for (const minute of [10, 12, 14, 16]) {
    await go(at(minute), readers);
    // the database stamps its own rows
    for (const r of log) r.created_at ??= at(minute).toISOString();
  }
  expect(new Set(sentTo()).size).toBe(250);
  expect(t.send).toHaveBeenCalledTimes(250);
});

it("asks the provider for no more than it takes in a second", async () => {
  database({ "student/welcome-free": ON });
  const at: number[] = [];
  t.send.mockImplementation(async () => at.push(Date.now()) > 0);
  await go(NOON, { "student/welcome-free": reader(crowd(60)) });
  const inASecond = at.map((from) => at.filter((x) => x >= from && x < from + 1_000).length);
  expect(at).toHaveLength(60);
  expect(Math.max(...inASecond)).toBeLessThanOrEqual(8);
});

it("holds back what a reader stopped, and never what is about their money or sessions", async () => {
  database(
    { "student/week": ON, "student/missed-session": ON },
    { mail_stops: [{ user_id: "u1", mails: null }] }
  );
  await go(NOON, {
    "student/week": reader([due("sunday:1", "u1"), due("sunday:1", "u2")]),
    "student/missed-session": reader([due("booking:1", "u1")]),
  });
  expect(sentTo().sort()).toEqual(["u1", "u2"]);
});

it("writes nothing by the clock to somebody whose account is gone", async () => {
  database(
    { "student/missed-session": ON },
    { mail_stops: [{ user_id: "u1", mails: ["closed"] }] }
  );
  await go(NOON, {
    "student/missed-session": reader([due("booking:1", "u1"), due("booking:1", "u2")]),
  });
  expect(sentTo()).toEqual(["u2"]);
});

it("writes an email only for someone not written to yet, and asks once when there is nothing to say", async () => {
  database({ "student/week": ON }, { mail_log: [{ key: "student/week:sunday:1:u1" }] });
  const write = vi.fn(async () => null);
  const readers = {
    "student/week": async () => [later("sunday:1", "u1", write), later("sunday:1", "u2", write)],
  };
  await go(NOON, readers);
  await go(new Date(NOON.getTime() + 600_000), readers);
  expect(write).toHaveBeenCalledOnce();
  expect(t.send).not.toHaveBeenCalled();
  expect(log.map((r) => r.key)).toContain("student/week:sunday:1:u2");
});

it("finds everyone who signed up, past the database's thousand rows a read", async () => {
  const created_at = NOON.toISOString();
  database(
    {},
    {
      users: Array.from({ length: 2_300 }, (_, i) => ({
        id: `u${i}`,
        role: "student",
        created_at,
        email: "a@example.com",
      })),
    }
  );
  const from = new Date(NOON.getTime() - DAY).toISOString();
  const to = new Date(NOON.getTime() + DAY).toISOString();
  const all = newPeople(t.db.client as never, "student", from, to);
  expect(new Set((await all).map((p) => p.id)).size).toBe(2_300);
});
