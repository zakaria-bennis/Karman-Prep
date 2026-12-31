// News of an outside tutor's session that waited to be sent again: never sent once it is wrong.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  send: vi.fn(async () => true),
  db: null as unknown as ReturnType<typeof import("@/test/memory-supabase").memorySupabase>,
}));
vi.mock("server-only", () => ({}));
vi.mock("./send", () => ({ sendMail: m.send }));
vi.mock("@/lib/integrations/resend/email-queue", () => ({ enqueueFailedEmail: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.db.client }));

import { sendAgain } from "./again";

const ADDED = "2027-01-04T17:00:00.123456+00:00";
const GONE = "2027-01-04T17:20:00+00:00";
const session = (id: string, more: object = {}) => ({
  id,
  tutor_user_id: "priya",
  student_user_id: "leo",
  minutes: 60,
  starts_at: "2027-01-06T18:00:00+00:00",
  created_at: ADDED,
  canceled_at: null,
  ...more,
});
/** What happens to one that waited: sent or not, and whether its key is free to be written anew. */
async function again(key: string, own: object[], log: object[] = []) {
  m.send.mockClear();
  m.db = memorySupabase({ tutor_own_sessions: own, mail_log: [{ key }, ...log] } as never);
  const wait = { id: key.split(":")[0], key, to: "a@example.invalid", mail: {} };
  await sendAgain(wait, new Date().toISOString());
  return { sent: m.send.mock.calls.length, held: m.db.tables.mail_log.some((r) => r.key === key) };
}
const added = `parent/own-added:leo:${ADDED}:dana@example.invalid`;
const canceled = `student/own-canceled:leo:${GONE}:leo`;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2027-01-04T18:00:00Z"), toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

it("sends an added one that still stands", async () => {
  expect(await again(added, [session("s1")])).toEqual({ sent: 1, held: true });
});

it("leaves one canceled or moved since to be written anew about what is left", async () => {
  const some = [session("s1", { canceled_at: GONE }), session("s2")];
  expect(await again(added, some)).toEqual({ sent: 0, held: false });
  const two = [session("s1"), session("s2")];
  expect(await again(added, two, [{ key: "own-moved:s1" }])).toEqual({ sent: 0, held: false });
  // the first is over by now
  const over = [session("s1", { starts_at: "2027-01-04T16:30:00+00:00" }), session("s2")];
  expect(await again(added, over)).toEqual({ sent: 0, held: false });
});

it("doesn't say a time is canceled once it is set again", async () => {
  const gone = session("s1", { canceled_at: GONE });
  expect(await again(canceled, [gone])).toEqual({ sent: 1, held: true });
  // its key is free: what was set again may be taken back
  expect(await again(canceled, [gone, session("s2", { created_at: GONE })])).toEqual({
    sent: 0,
    held: false,
  });
  // set again and canceled again: the later cancel is the news
  const later = session("s2", { created_at: GONE, canceled_at: "2027-01-04T17:50:00+00:00" });
  expect(await again(canceled, [gone, later])).toEqual({ sent: 0, held: false });
});

it("lets one go when nothing is left of it to say", async () => {
  const past = { starts_at: "2027-01-04T16:30:00+00:00" };
  expect(await again(added, [session("s1", past)])).toEqual({ sent: 0, held: true });
  expect(await again(added, [session("s1", { canceled_at: GONE })])).toEqual({
    sent: 0,
    held: true,
  });
});

it("is written anew when some or all canceled times are set again, and let go after half a day", async () => {
  const NEXT = "2027-01-13T18:00:00+00:00";
  const gone = [
    session("s1", { canceled_at: GONE }),
    session("s2", { canceled_at: GONE, starts_at: NEXT }),
  ];
  const first = session("s3", { created_at: GONE });
  expect(await again(canceled, [...gone, first])).toEqual({ sent: 0, held: false });
  const second = session("s4", { created_at: GONE, starts_at: NEXT });
  expect(await again(canceled, [...gone, first, second])).toEqual({ sent: 0, held: false });
  // another tutor's session at that time is no answer to it
  const other = session("s5", { tutor_user_id: "omar", created_at: GONE });
  expect(await again(canceled, [gone[0], other])).toEqual({ sent: 1, held: true });
  vi.setSystemTime(new Date("2027-01-05T08:00:00Z"));
  expect(await again(canceled, [...gone, first, second])).toEqual({ sent: 0, held: true });
});

it("gives up on one that keeps changing, so the admin sees it", async () => {
  vi.setSystemTime(new Date("2027-01-05T08:00:00Z"));
  const some = [session("s1", { canceled_at: GONE }), session("s2")];
  await expect(again(added, some)).rejects.toThrow("never sent");
});

it("tries again later when its key could not be freed", async () => {
  const mem = memorySupabase({
    tutor_own_sessions: [session("s1", { canceled_at: GONE }), session("s2")],
    mail_log: [{ key: added }],
  } as never);
  const from = mem.client.from.bind(mem.client);
  const refuse = { eq: async () => ({ error: { message: "down" } }) };
  mem.client.from = ((table: string) =>
    table === "mail_log"
      ? Object.assign(from(table), { delete: () => refuse })
      : from(table)) as never;
  m.db = mem;
  const wait = { id: "parent/own-added", key: added, to: "a@example.invalid", mail: {} };
  await expect(sendAgain(wait, "")).rejects.toThrow("down");
});

it("leaves every other email as it was", async () => {
  expect((await again("student/week:sunday:1:u1", [])).sent).toBe(1);
});
