// News of an outside tutor's session that waited to be sent again: never sent once it is wrong.
import { beforeEach, expect, it, vi } from "vitest";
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
  student_user_id: "leo",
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

beforeEach(() => vi.clearAllMocks());

it("sends an added one that still stands", async () => {
  expect(await again(added, [session("s1")])).toEqual({ sent: 1, held: true });
});

it("leaves one canceled or moved since to be written anew about what is left", async () => {
  const some = [session("s1", { canceled_at: GONE }), session("s2")];
  expect(await again(added, some)).toEqual({ sent: 0, held: false });
  expect(await again(added, [session("s1")], [{ key: "own-moved:s1" }])).toEqual({
    sent: 0,
    held: false,
  });
});

it("doesn't say a time is canceled once it is set again", async () => {
  const gone = session("s1", { canceled_at: GONE });
  expect(await again(canceled, [gone])).toEqual({ sent: 1, held: true });
  expect(await again(canceled, [gone, session("s2", { created_at: GONE })])).toEqual({
    sent: 0,
    held: true,
  });
});

it("leaves every other email as it was", async () => {
  expect((await again("student/week:sunday:1:u1", [])).sent).toBe(1);
});
