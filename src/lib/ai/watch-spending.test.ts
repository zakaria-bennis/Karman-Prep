// The two-minute job for the AI's day: the hourly count of students, and the two emails to the founder.
import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey } from "@/lib/student/streak";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ send: vi.fn(), db: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.db }));
vi.mock("@/lib/integrations/resend/client", () => ({ resend: {}, FROM: "karman" }));
vi.mock("@/lib/integrations/resend/send-checked-email", () => ({ sendCheckedEmail: m.send }));
import { dayStop } from "./day-stop";
import { stopToday, withinCap } from "./ledger";
import { countActive, emailFor, watchSpending } from "./watch-spending";

const NOW = Date.now();
const HOUR = 3_600_000;
const log = vi.spyOn(console, "error");

/** The database: what today cost, in dollars, and the last count. `counts` is what a new count finds. */
function day(dollars: number, students: number | null, counts: number | Error = 5000, tried = 0) {
  const { client } = memorySupabase({
    ai_spend: [{ day: dayKey(NOW), micros: dollars * 1_000_000 }],
    ai_active_students: [{ id: 1, students, tried_at: new Date(NOW - tried).toISOString() }],
    question_ask_log: [],
  });
  const from = client.from.bind(client);
  let next = 1;
  client.from = ((table: string) => {
    const q = from(table as never) as unknown as { insert: (row: object) => unknown };
    const insert = q.insert.bind(q);
    q.insert = (row) => insert({ id: next++, ...row });
    return q;
  }) as never;
  const rpc = vi.fn(async () => {
    if (counts instanceof Error) return { data: null, error: counts };
    await (
      from("ai_active_students" as never) as never as SupabaseClient["from"] & {
        update: (row: object) => { eq: (c: string, v: number) => Promise<unknown> };
      }
    )
      .update({ students: counts })
      .eq("id", 1);
    return { data: counts, error: null };
  });
  (client as unknown as { rpc: unknown }).rpc = rpc;
  m.db = client;
  return { db: client as unknown as SupabaseClient, rpc };
}
const subjects = () => m.send.mock.calls.map(([, mail]) => mail.subject);

beforeEach(() => {
  m.send.mockReset().mockResolvedValue(undefined);
  log.mockReset().mockImplementation(() => {});
  vi.stubEnv("MODERATION_ALERT_EMAIL", "");
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@home.test");
});

it("counts once an hour, and keeps what it found", async () => {
  const { db, rpc } = day(0, null, 5000, 2 * HOUR);
  await countActive(db, NOW);
  await countActive(db, NOW + HOUR - 1);
  expect(rpc).toHaveBeenCalledTimes(1);
  expect((await stopToday(() => db)).micros).toBe(50_000_000);
  await countActive(db, NOW + HOUR);
  expect(rpc).toHaveBeenCalledTimes(2);
});
it("keeps the last count when a new one fails, and waits an hour before the next", async () => {
  const { db, rpc } = day(0, 7000, new Error("too slow"), 2 * HOUR);
  await watchSpending(() => db, NOW);
  await watchSpending(() => db, NOW + 120_000);
  expect(rpc).toHaveBeenCalledTimes(1);
  expect((await stopToday(() => db)).micros).toBe(70_000_000);
});
it("counts nobody when a student asks, and is $20 when the last count cannot be read", async () => {
  const { db, rpc } = day(19, 7000, 5000, 2 * HOUR);
  const from = db.from.bind(db);
  expect(await withinCap(() => db, NOW)).toBe(true);
  expect(rpc).not.toHaveBeenCalled();
  db.from = ((table: string) => {
    if (table === "ai_active_students") throw new Error("down");
    return from(table);
  }) as never;
  expect(await stopToday(() => db)).toMatchObject({ micros: 20_000_000, students: null });
  expect(await withinCap(() => db, NOW)).toBe(true);
});
it("leaves room up to the stop that the students set", async () => {
  expect(await withinCap(() => day(49.99, 5000).db, NOW)).toBe(true);
  expect(await withinCap(() => day(50, 5000).db, NOW)).toBe(false);
  expect(await withinCap(() => day(50, 6000).db, NOW)).toBe(true);
});

it("tells the founder once at 80 percent, and once at the stop", async () => {
  day(39.99, 5000);
  await watchSpending(undefined, NOW);
  expect(subjects()).toEqual([]);
  const near = day(40, 5000);
  await watchSpending(undefined, NOW);
  await watchSpending(undefined, NOW);
  expect(subjects()).toEqual(["Karman's AI has used 80 percent of today's money"]);
  await near.db.from("ai_spend").update({ micros: 51_200_000 }).eq("day", dayKey(NOW));
  await watchSpending(undefined, NOW);
  await watchSpending(undefined, NOW);
  expect(subjects().slice(1)).toEqual(["Karman's AI has reached today's stop"]);
  const mail = m.send.mock.calls[1][1];
  expect(mail.to).toBe("founder@home.test");
  expect(mail.text).toContain("The AI has cost $51.20 today.");
  expect(mail.text).toContain("Today's stop is $50. 5,000 students answered a question");
  expect(mail.text).toContain("The check on chat messages goes on");
});
it("sends an email again that did not go out", async () => {
  day(45, 5000);
  m.send.mockRejectedValueOnce(new Error("refused"));
  await watchSpending(undefined, NOW);
  await watchSpending(undefined, NOW);
  await watchSpending(undefined, NOW);
  expect(m.send).toHaveBeenCalledTimes(2);
});
it("names no company, and says nothing while the AI is turned off by a stop of 0", () => {
  const stop = dayStop({}, 5000);
  for (const spent of [45_000_000, 60_000_000])
    expect(JSON.stringify(emailFor(spent, stop))).not.toMatch(/deepseek|anthropic|sonnet|openai/i);
  expect(emailFor(0, dayStop({ AI_DAY_MOST: "0" }, 5000))).toBeNull();
});
