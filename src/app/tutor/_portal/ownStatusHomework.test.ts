// The homework of an outside tutor's status, against an in-memory database and a provider that takes each name once:
// two pages sending it set it once, and it stays when its email may have gone. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const T = "00000000-0000-4000-8000-0000000000a2";
const S = "00000000-0000-4000-8000-0000000000a1";
const SESSION = "00000000-0000-4000-8000-0000000000b1";
const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  /** What each name went out with; null while it is on its way. */
  names: new Map<string, string | null>(),
  /** Answers still to be lost. */
  lose: 0,
  refuse: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
const no = (name: string) => ({ data: null, error: { name, message: "" } });
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@karmanprep.com",
  resend: {
    emails: {
      send: async ({ text }: { text: string }, { idempotencyKey: key }: Record<string, string>) => {
        if (h.refuse) return no("rate_limit_exceeded");
        const had = h.names.get(key);
        if (had === null) return no("concurrent_idempotent_requests");
        if (had !== undefined && had !== text) return no("invalid_idempotent_request");
        h.names.set(key, null);
        await new Promise((r) => setTimeout(r, 40));
        h.names.set(key, text);
        if (h.lose-- > 0) throw new Error("socket hang up");
        return { data: { id: "m" }, error: null };
      },
    },
  },
}));
vi.mock("@/lib/question-ask/limit", () => ({
  takeAsk: async () => ({ ok: true, left: 1, giveBack: async () => {} }),
}));
const caller = {
  userId: T,
  clerkId: "ct",
  name: "Tam",
  kind: "affiliate",
  zone: "America/Chicago",
};
vi.mock("@/lib/tutor-portal/code-student", () => ({
  codeStudent: async () => ({ caller, studentUserId: S }),
}));
vi.mock("./actions", () => ({
  actionAssign: async ({ skillIds, dueOn, send }: Record<string, never>) => {
    const { giveHomework } = await import("@/lib/tutor-portal/give");
    const to = [{ id: S, clerkId: "cs" }];
    const done = await giveHomework({ by: T, to, work: { skillIds, dueOn }, send, whole: true });
    return { ok: true, value: Object.keys(done!.got).length };
  },
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { dayWords, timeRange } from "@/lib/tutor-portal/status";
import { actionSendCodeStatus } from "./code-status-actions";

const press = (
  text = "Sam did well.",
  sessionId: string | undefined = SESSION,
  dueOn = "2027-01-08",
  email = "p@example.com"
) =>
  actionSendCodeStatus({
    ...{ studentClerkId: "cs", text, sessionId, email },
    homework: { skillIds: [SKILLS72[0].id], dueOn },
  });
const homework = () => h.db.tables.tutor_homework.length;

beforeEach(() => {
  Object.assign(h, { lose: 0, refuse: false });
  h.names.clear();
  const start = new Date(Date.now() - 4_000_000).toISOString();
  h.db = memorySupabase(
    {
      users: [
        { id: S, clerk_id: "cs", first_name: "Sam", role: "student" },
        { id: T, clerk_id: "ct", role: "student" },
      ],
      tutor_own_sessions: [
        {
          ...{ id: SESSION, tutor_user_id: T, student_user_id: S, starts_at: start, minutes: 60 },
          ...{ status_sent_at: null, no_show_at: null, canceled_at: null },
        },
      ],
      tutor_affiliate_redemptions: [
        { student_user_id: S, removed_at: null, parent_email: "p@example.com" },
      ],
      ...{ tutor_homework: [], quiz_runs: [], parent_session_notes: [] },
      ...{ tutor_session_plans: [], tutor_settings: [] },
    },
    { latencyMs: 2 }
  );
});

it.each([SESSION, undefined])("is set once when two pages send at once (%s)", async (about) => {
  const both = await Promise.all([press(undefined, about), press(undefined, about)]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(homework()).toBe(1);
});

it("stays when the answers were lost, and other words are sent after", async () => {
  h.lose = 2;
  expect(await press()).toMatchObject({
    ok: false,
    error: expect.stringMatching(/tell/),
  });
  expect(homework()).toBe(1);
  expect((await press("Sam did very well.")).ok).toBe(false);
  expect(homework()).toBe(1);
});

it("goes to a corrected address after a lost answer, with its words kept and its homework set once", async () => {
  h.lose = 2;
  await press(undefined, SESSION, undefined, "wrong@example.com");
  expect((await press(undefined, SESSION, undefined, "right@example.com")).ok).toBe(true);
  expect(h.names.size).toBe(2);
  expect(homework()).toBe(1);
  expect(h.db.tables.tutor_own_sessions[0]).toMatchObject({
    status_sent_how: "karman",
    status_sent_text: "Sam did well.",
  });
});

it("is set again when the tutor took it back after a lost answer, and not when that press is refused", async () => {
  h.lose = 2;
  await press();
  const takeBack = () =>
    Object.assign(h.db.tables.tutor_homework[0], {
      status: "cancelled",
      cancelled_at: "2027-01-02",
    });
  takeBack();
  expect((await press()).ok).toBe(true);
  expect(h.db.tables.tutor_homework).toMatchObject([{ status: "assigned", cancelled_at: null }]);
  h.db.tables.tutor_own_sessions[0].status_sent_at = null;
  h.db.tables.tutor_own_sessions[0].status_sent_how = null;
  takeBack();
  h.refuse = true;
  expect((await press()).ok).toBe(false);
  expect(h.db.tables.tutor_homework.filter((x) => x.status === "assigned")).toEqual([]);
});

it("stays when the next press is refused, and goes when nothing of it went", async () => {
  h.lose = 2;
  await press();
  h.refuse = true;
  await press();
  expect(homework()).toBe(1);
  h.db.tables.tutor_homework.length = 0;
  await press();
  expect(homework()).toBe(0);
});

it("leaves the words alone when the next session in them isn't on the Schedule, and says so", async () => {
  const words =
    "The next session is scheduled for Friday, January 8, from 7 to 8 PM. See you then.";
  expect(await press(words)).toEqual({
    ok: false,
    error: "The next session isn't on your Schedule. Add it there, or send without it.",
  });
  expect([homework(), h.names.size]).toEqual([0, 0]);
});

it("never takes the session it is about for the next one", async () => {
  const at = (ms: number) => new Date(Date.now() + ms).toISOString();
  const own = h.db.tables.tutor_own_sessions;
  const start = at(-30 * 60_000);
  own[0].starts_at = start;
  const words = (iso: string) => `The next session is scheduled for ${dayWords(iso, caller.zone)}.`;
  const later = at(5 * 86_400_000);
  own.push({ ...own[0], id: "n5", starts_at: later });
  expect((await press(words(later))).ok).toBe(true);
});

it("is not sent with a next session that was canceled: the words come back with the one there is", async () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const key = (n: number) =>
    new Date(day(n)).toLocaleDateString("en-CA", { timeZone: caller.zone });
  const letter = (n: number) => {
    const end = new Date(Date.parse(day(n)) + 3_600_000).toISOString();
    const hours = timeRange(day(n), end, caller.zone).replace("–", " to ");
    return `For homework, Sam was assigned a practice set on Volume in the Karman portal, due ${dayWords(day(n), caller.zone)}. The next session is scheduled for ${dayWords(day(n), caller.zone)}, from ${hours}.\n\nMy own line.`;
  };
  const session = (n: number, canceled_at: string | null) => ({
    ...{ id: `n${n}`, tutor_user_id: T, student_user_id: S, starts_at: day(n), minutes: 60 },
    ...{ status_sent_at: null, no_show_at: null, canceled_at },
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  h.db.tables.tutor_own_sessions.push(session(2, day(0)), session(5, null));
  const words = letter(5);
  const r = await press(letter(2), SESSION, key(2));
  expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/Nothing was sent/) });
  expect((r as { right?: string }).right).toBe(words);
  expect([homework(), h.names.size]).toEqual([0, 0]);
  expect((await press(words, SESSION, key(5))).ok).toBe(true);
  vi.useRealTimers();
});
