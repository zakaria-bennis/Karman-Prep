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
import { dayWords, nextSentence } from "@/lib/tutor-portal/status";
import { actionSendCodeStatus } from "./code-status-actions";

type Input = Parameters<typeof actionSendCodeStatus>[0];
type More = Partial<
  Pick<Input, "email" | "letter" | "next" | "zone" | "tutorZone"> & { dueOn: string; skill: number }
>;
const press = (
  text = "Sam did well.",
  /** Null: a letter about none. */
  about: string | null = SESSION,
  { dueOn = "2027-01-08", email = "p@example.com", skill = 0, ...more }: More = {}
) =>
  actionSendCodeStatus({
    ...{ studentClerkId: "cs", text, sessionId: about ?? undefined, email, ...more },
    homework: { skillIds: [SKILLS72[skill].id], dueOn },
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

it.each([SESSION, null])("is set once when two pages send at once (%s)", async (about) => {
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
  await press(undefined, SESSION, { email: "wrong@example.com" });
  expect((await press(undefined, SESSION, { email: "right@example.com" })).ok).toBe(true);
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

const LETTERS = [0, 1].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
it("is set once when two pages send one letter about no session", async () => {
  const both = await Promise.all(LETTERS.map((letter) => press(undefined, null, { letter })));
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(homework()).toBe(1);
});

it.each([SESSION, null])(
  "is what the words that go name, after a lost answer (%s)",
  async (about) => {
    h.lose = 2;
    const of = { letter: LETTERS[0] };
    await press("Due Jan 8.", about, { ...of, email: "wrong@example.com" });
    const other = { ...of, dueOn: "2027-01-12", skill: 1 };
    expect((await press("Due Jan 12.", about, other)).ok).toBe(true);
    expect(h.db.tables.tutor_homework).toMatchObject([
      { target_id: SKILLS72[1].id, due_on: "2027-01-12", status: "assigned" },
    ]);
  }
);

it("is the earlier press's again when its words are the ones that went", async () => {
  h.lose = 2;
  await press("Due Jan 8.");
  expect(await press("Due Jan 12.", SESSION, { dueOn: "2027-01-12" })).toMatchObject({
    error: "This status has already been sent.",
  });
  expect(h.db.tables.tutor_homework).toMatchObject([{ due_on: "2027-01-08" }]);
});

it("promises one email only while the words stay the same", async () => {
  h.lose = 2;
  const r = await press("Dear all.", null);
  expect(r).toMatchObject({
    error: expect.stringMatching(/today: with the same words, the parents get it only once/),
  });
  expect((await press("Dear both.", null)).ok).toBe(true);
  expect(h.names.size).toBe(2);
});

it("never takes the session it is about for the next one", async () => {
  const at = (ms: number) => new Date(Date.now() + ms).toISOString();
  const own = h.db.tables.tutor_own_sessions;
  const start = at(-30 * 60_000);
  own[0].starts_at = start;
  const words = (iso: string) => `The next session is scheduled for ${dayWords(iso, caller.zone)}.`;
  const later = at(5 * 86_400_000);
  own.push({ ...own[0], id: "n5", starts_at: later });
  const end = new Date(Date.parse(later) + 3_600_000).toISOString();
  expect((await press(words(later), SESSION, { next: { id: "n5", start: later, end } })).ok).toBe(
    true
  );
});

it("stops once when the next session is another one than the page had, and leaves the tutor's words", async () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const session = (n: number, canceled_at: string | null) => ({
    ...{ id: `n${n}`, tutor_user_id: T, student_user_id: S, starts_at: day(n), minutes: 60 },
    ...{ status_sent_at: null, no_show_at: null, canceled_at },
  });
  const had = (n: number) => ({
    ...{ id: `n${n}`, start: day(n), end: new Date(Date.parse(day(n)) + 3_600_000).toISOString() },
  });
  const ours = (n: number) => nextSentence(had(n), { zone: caller.zone });
  vi.useFakeTimers({ toFake: ["Date"] });
  h.db.tables.tutor_own_sessions.push(session(2, day(0)), session(5, null));
  const stopped = { error: expect.stringMatching(/Check your words, then press Send again\.$/) };
  expect(await press(ours(2), SESSION, { next: had(2) })).toMatchObject({
    ...stopped,
    right: { text: ours(5), next: had(5) },
  });
  const own = ours(2).replace(/\.$/, "! We start at 7 ET.");
  expect(await press(own, SESSION, { next: had(2) })).toMatchObject({
    ...stopped,
    right: { text: own, next: had(5) },
  });
  expect([homework(), h.names.size]).toEqual([0, 0]);
  expect((await press(own, SESSION, { next: had(5) })).ok).toBe(true);
  vi.useRealTimers();
});

it("compares the next session by the family's clock, and the day homework is due by the tutor's", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2027-01-03T12:00:00Z") });
  const had = (n: number) => ({
    ...{ id: `n${n}`, start: `2027-01-0${n}T01:00:00.000Z`, end: `2027-01-0${n}T02:00:00.000Z` },
  });
  h.db.tables.tutor_own_sessions.push({
    ...{ id: "n5", tutor_user_id: T, student_user_id: S, starts_at: had(5).start, minutes: 60 },
    ...{ status_sent_at: null, no_show_at: null, canceled_at: null },
  });
  const away = { zone: "Asia/Kolkata", tutorZone: "America/Chicago" };
  const words = (n: number, due: string) =>
    `For homework, Sam has Percentages, due ${due}. ${nextSentence(had(n), away)}`;
  const r = await press(words(4, "Sunday, January 3"), SESSION, { next: had(4), ...away });
  vi.useRealTimers();
  expect(r).toMatchObject({
    ok: false,
    error: expect.stringContaining("Tuesday, January 5, 6:30 to 7:30 AM."),
    right: { text: words(5, "Monday, January 4"), next: had(5) },
  });
});

it("sends words of a next session that isn't on the Schedule as they are", async () => {
  expect(
    (await press("The next session is scheduled for Friday, January 8, from 7 to 8 PM.")).ok
  ).toBe(true);
});
