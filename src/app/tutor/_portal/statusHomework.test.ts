// Send and set homework: the status goes and the homework is set, or neither, whatever refused it. Against an
// in-memory database, so the rows written are the rows checked. Made-up people.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  mail: vi.fn(),
  booking: {} as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: h.mail } },
}));
const tutor = {
  ...{ clerkId: "c-t", userId: "u-t", role: "tutor", kind: "staff", first: "Dana" },
  ...{ name: "Dana Reyes", email: "dana@example.com", readOnly: false, zone: "America/Chicago" },
};
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => tutor,
  tutorWriter: async () => tutor,
  mayTeach: async () => true,
  ownsBooking: async () => h.booking,
  clerkIdOf: async () => "c-ana",
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/tutor-pay/hold", () => ({ holdUnheld: async () => {} }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));
vi.mock("@/lib/tutor-portal/start", () => ({ startLink: vi.fn() }));

import { SKILLS72 } from "@/lib/skills/ids72";
import { dayWords, nextSentence } from "@/lib/tutor-portal/status";
import type { Right } from "@/lib/tutor-portal/status-server";
import { actionSendStatus } from "./status-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const MIN = 60_000;
const at = (min: number) => new Date(Date.now() + min * MIN).toISOString();
const SKILLS = [SKILLS72[0].id, SKILLS72[1].id];
const DUE = at(3 * 1440).slice(0, 10);
const WORDS = "Session Duration\n\n7-8 PM (1 hour)\n\nSession Summary\n\nAna worked on circles.";
const press = (text = WORDS, skillIds = SKILLS, dueOn = DUE, next: Right["next"] = null) =>
  actionSendStatus({
    ...{ bookingId: ID, subject: "Ana Status (1/5)", via: ["portal", "email"] },
    text,
    ...(skillIds.length > 0 && { homework: { skillIds, dueOn } }),
    next,
  });
const homework = () => h.db.tables.tutor_homework;
const told = () => h.db.tables.parent_session_notes;
const open = (more: object = {}, opts: object = {}, start = -70) => {
  h.booking = { studentId: "u-ana", start: at(start), end: at(start + 60), minutes: 60 };
  h.booking.status = "scheduled";
  const db = memorySupabase(
    {
      users: [
        { id: "u-ana", clerk_id: "c-ana", first_name: "Ana" },
        { id: "u-t", clerk_id: "c-t", first_name: "Dana", hourly_rate: 50 },
        { id: "u-p", clerk_id: "c-p", first_name: "Pat", email: "pat@example.com" },
      ],
      bookings: [
        {
          ...{ id: ID, recap_email_sent: false, session_id: "s1", status: "scheduled" },
          ...{ tutor_id: "u-t", cohort_id: null, plan_tier: "private", ...more },
        },
      ],
      sessions: [
        { id: "s1", recap_email_sent: false, cohort_id: null, payout_status: "not_eligible" },
      ],
      parent_student_links: [
        {
          ...{ student_user_id: "u-ana", parent_user_id: "u-p" },
          parent: { id: "u-p", email: "pat@example.com", time_zone: null },
        },
      ],
      ...{ tutor_homework: [], parent_session_notes: [], tutor_notes: [], quiz_runs: [] },
      ...{ status_email_log: [], tutor_session_plans: [], session_attendance: [] },
      ...{ cohort_members: [], email_failures: [] },
    },
    opts
  );
  h.db = db;
};

beforeEach(() => {
  vi.clearAllMocks();
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  open();
});

it("goes with its homework", async () => {
  expect(await press()).toMatchObject({ ok: true, value: { homework: { value: 2 } } });
  expect(homework().map((r) => r.target_id)).toEqual(SKILLS);
  expect(told()).toHaveLength(1);
});

it("sets none for a session that has not begun, was canceled, or has its status already", async () => {
  open({}, {}, 7 * 1440);
  expect((await press()).ok).toBe(false);
  open({ status: "cancelled" });
  expect((await press()).ok).toBe(false);
  open({ recap_email_sent: true, recap_sent_at: at(-5) });
  expect(await press()).toMatchObject({ ok: false, over: "sent" });
  expect(homework()).toEqual([]);
});

it("is not said to have gone while another page is still sending it", async () => {
  open({ recap_email_sent: true, recap_sent_at: null });
  const r = await press();
  expect(r).toEqual({ ok: false, error: "Another page is sending this now." });
  expect(homework()).toEqual([]);
}, 9000);

it("can be sent again when a send was cut off half way, and by one press alone", async () => {
  const left = { recap_email_sent: true, recap_sent_at: null, scheduled_start: at(-70) };
  open({ ...left, updated_at: at(-6) });
  const both = await Promise.all([press(), press()]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(told()).toHaveLength(1);
});

it("is not sent, nor counted as sent, when the parents can't be read", async () => {
  open({}, { fails: (table: string) => table === "parent_student_links" });
  expect(await press()).toEqual({ ok: false, error: "That didn't send. Try again." });
  expect([homework(), told(), marked()]).toEqual([[], [], false]);
  expect(h.mail).not.toHaveBeenCalled();
});

describe("a next session that is another one than the page had", () => {
  const Z = tutor.zone;
  const next = (days: number, more: object = {}) => ({
    ...{ id: `n${days}`, student_id: "u-ana", tutor_id: "u-t", cohort_id: null },
    ...{ plan_tier: "private", status: "scheduled", recap_email_sent: false },
    ...{ scheduled_start: at(days * 1440), scheduled_end: at(days * 1440 + 60), ...more },
  });
  const had = (days: number) => ({
    ...{ id: `n${days}`, start: at(days * 1440), end: at(days * 1440 + 60) },
  });
  const due = (days: number) => dayWords(at(days * 1440), Z);
  const ours = (days: number) => nextSentence(had(days), { zone: Z, zoneNamed: true });
  const letter = (days: number) =>
    `For homework, Ana was assigned a practice set on Volume in the Karman portal, due ${due(days)}. ${ours(days)}\n\nMy own line.`;
  const quiet = () => {
    expect([homework(), told()]).toEqual([[], []]);
    expect(h.mail).not.toHaveBeenCalled();
    expect(marked()).toBe(false);
  };
  const go = (text: string, known: Right["next"]) => press(text, SKILLS, "2027-01-10", known);
  beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2027-01-05T18:00:00Z") }));
  afterEach(() => vi.useRealTimers());

  it("stops the send once: our own sentence comes back with the one there is, and then it goes", async () => {
    h.db.tables.bookings.push(next(2, { status: "cancelled" }), next(5));
    const r = await go(letter(2), had(2));
    expect(r).toMatchObject({
      ok: false,
      error:
        "The next session is now Sunday, January 10, 12 to 1 PM CST. The homework is now due Sunday, January 10. Check your words, then press Send again.",
      right: { text: letter(5), due: "2027-01-10", next: had(5) },
    });
    quiet();
    expect((await go(letter(5), (r as { right: Right }).right.next)).ok).toBe(true);
  });

  it("leaves every word of the tutor's: canceled, moved or new, it goes at the second press", async () => {
    const words = `${ours(2).slice(0, -1)}, and please call me at 6 PM that day. ${WORDS}`;
    const moved = { scheduled_start: at(2 * 1440 + 60), scheduled_end: at(2 * 1440 + 120) };
    for (const rows of [[next(2, { status: "cancelled" })], [next(2, moved)], [next(1)]]) {
      open();
      h.db.tables.bookings.push(...rows);
      const { right } = (await go(words, had(2))) as { right: Right };
      expect(right.text).toBe(words);
      quiet();
      expect((await go(words, right.next)).ok).toBe(true);
      expect(told()[0].body).toContain(words);
      h.mail.mockClear();
    }
  });

  it("is no matter while it is the same one: the words go as they are, whatever they say", async () => {
    h.db.tables.bookings.push(next(2));
    expect((await go(`See you at seven in the evening! ${letter(9)}`, had(2))).ok).toBe(true);
  });

  it("sends nothing when the next session can't be read", async () => {
    const from = h.db.client.from.bind(h.db.client);
    let reads = 0;
    h.db.client.from = ((table: string) => {
      if (table === "bookings" && ++reads === 2) throw new Error("no connection");
      return from(table);
    }) as never;
    expect(await go(letter(2), had(2))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Try again/),
    });
    quiet();
  });
});

it("sets none when it was canceled at the very moment of sending", async () => {
  const row = h.db.tables.bookings[0];
  const from = h.db.client.from.bind(h.db.client);
  let reads = 0;
  // read as standing, then canceled before it is claimed
  h.db.client.from = ((table: string) => {
    if (table === "bookings" && reads++ === 2) row.status = "cancelled";
    return from(table);
  }) as never;
  expect(await press()).toMatchObject({
    ok: false,
    error: "This session was canceled, so nothing was sent.",
    over: "off",
  });
  expect(homework()).toEqual([]);
  expect(h.mail).not.toHaveBeenCalled();
});

it("takes it back when the parents' email did not go, and sets it once when the next press does", async () => {
  h.mail.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", message: "" } });
  expect((await press()).ok).toBe(false);
  expect(homework()).toEqual([]);
  expect(told()).toEqual([]);
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  expect((await press()).ok).toBe(true);
  expect(homework()).toHaveLength(2);
});

it("leaves homework they had before when it takes its own back", async () => {
  const had = {
    ...{ id: "old", student_user_id: "u-ana", kind: "skill_practice", target_id: SKILLS[0] },
    ...{ exam_form: null, title: "x", due_on: DUE, status: "assigned", created_at: at(-999) },
  };
  homework().push(had);
  h.mail.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", message: "" } });
  await press();
  expect(homework().map((r) => r.id)).toEqual(["old"]);
});

it("sends nothing when the homework was not set", async () => {
  open({}, { refuses: (_: string, table: string) => table === "tutor_homework" });
  expect(await press()).toMatchObject({
    ok: false,
    error: expect.stringMatching(/Nothing was sent/),
  });
  expect(told()).toEqual([]);
  expect(h.mail).not.toHaveBeenCalled();
  expect(h.db.tables.bookings[0].recap_email_sent).toBe(false);
});

it("is sent and set once from two presses", async () => {
  const both = await Promise.all([press(), press()]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(both.find((r) => !r.ok)).toEqual({
    ok: false,
    error: "This session's status already went out.",
    over: "sent",
  });
  expect(homework()).toHaveLength(2);
  expect(told()).toHaveLength(1);
});

/** A provider that takes each name once. `lose`: answers that never come back; `down`: and nothing reached it. */
const provider = ({ lose = 0, down = 0 }) => {
  const names = new Map<string, string>();
  const no = (name: string) => ({ data: null, error: { name, message: "" } });
  const at = { lose, down, refuse: false, names };
  h.mail.mockImplementation(
    async ({ text }: { text: string }, { idempotencyKey: key }: { idempotencyKey: string }) => {
      if (at.refuse) return no("rate_limit_exceeded");
      if (at.down-- > 0) throw new Error("socket hang up");
      const had = names.get(key);
      if (had !== undefined && had !== text) return no("invalid_idempotent_request");
      names.set(key, text);
      if (at.lose-- > 0) throw new Error("socket hang up");
      return { data: { id: "m1" }, error: null };
    }
  );
  return at;
};
const OTHER = `${WORDS} She did well.`;
const pay = () => h.db.tables.sessions[0].payout_status;
const marked = () => h.db.tables.bookings[0].recap_email_sent;

it("asks once more when the answer was lost, and is sent and paid once", async () => {
  const { names } = provider({ lose: 1 });
  expect((await press()).ok).toBe(true);
  expect([names.size, homework().length, pay(), marked()]).toEqual([1, 2, "pending", true]);
});

it("keeps its homework when it may have gone, and other words bring no second email", async () => {
  const { names } = provider({ lose: 2 });
  const first = await press();
  const then = [homework().length, told().length, pay(), marked()];
  // the next press learns that it had gone: it counts as sent, in the words the parents have
  const next = await press(OTHER, [SKILLS72[2].id]);
  expect([...names.values()]).toEqual([WORDS]);
  expect(first).toMatchObject({ ok: false, error: expect.stringMatching(/couldn't tell/) });
  expect(then).toEqual([2, 0, "not_eligible", false]);
  expect(next).toMatchObject({ ok: true, value: { earlier: true, homework: null } });
  expect(homework().map((r) => r.target_id)).toEqual(SKILLS);
  expect([told().length, pay(), marked()]).toEqual([1, "pending", true]);
  expect(JSON.stringify([told(), h.db.tables.bookings])).not.toContain("She did well");
  expect((await press(OTHER)).ok).toBe(false);
  expect(told()).toHaveLength(1);
});

it("sends the same words again once, and the new words when the first never went", async () => {
  const same = provider({ lose: 2 });
  await press();
  expect((await press()).ok).toBe(true);
  expect([same.names.size, homework().length, told().length, pay()]).toEqual([1, 2, 1, "pending"]);
  open();
  const { names } = provider({ down: 2 });
  await press();
  expect((await press(OTHER)).ok).toBe(true);
  expect([...names.values()]).toEqual([OTHER]);
  expect([homework().length, pay(), marked()]).toEqual([2, "pending", true]);
});

it("claims no words for the email when two presses with other words were lost", async () => {
  const mail = provider({ lose: 2 });
  await press();
  mail.down = 2;
  await press(OTHER);
  const r = await press(`${WORDS} Last words.`);
  expect([...mail.names.values()]).toEqual([WORDS]);
  expect(r).toMatchObject({ ok: true, value: { earlier: "unsure" } });
  // the portal has the words on the screen, and neither lost press is given as what was sent
  expect(told().map((x) => x.body)).toEqual([expect.stringContaining("Last words.")]);
  expect([pay(), marked()]).toEqual(["pending", true]);
});

it("is in step with the words that go: an earlier press's other homework is moved or taken back", async () => {
  const later = at(9 * 1440).slice(0, 10);
  const mail = provider({ down: 2 });
  await press();
  expect(homework()).toHaveLength(2);
  // refused: as the earlier press left it, which may have gone
  mail.refuse = true;
  await press(OTHER, [SKILLS72[2].id], later);
  expect(homework().map((r) => [r.target_id, r.due_on])).toEqual(SKILLS.map((id) => [id, DUE]));
  mail.refuse = false;
  expect((await press(OTHER, [SKILLS[0], SKILLS72[2].id], later)).ok).toBe(true);
  expect(homework().map((r) => [r.target_id, r.due_on])).toEqual([
    [SKILLS[0], later],
    [SKILLS72[2].id, later],
  ]);
  open();
  provider({ down: 2 });
  await press();
  expect((await press(OTHER, [])).ok).toBe(true);
  expect(homework()).toEqual([]);
});

it("still keeps that homework when the next press is refused", async () => {
  const mail = provider({ lose: 2 });
  await press();
  mail.refuse = true;
  expect(await press()).toMatchObject({ ok: false, error: expect.stringMatching(/couldn't tell/) });
  expect([homework().length, pay(), marked()]).toEqual([2, "not_eligible", false]);
});

it("counts as sent when one parent has it, and keeps the one it may not have reached", async () => {
  const sam = { id: "u-q", email: "sam@example.com", time_zone: null };
  h.db.tables.users.push({ ...sam, clerk_id: "c-q", first_name: "Sam" });
  h.db.tables.parent_student_links.push({
    ...{ student_user_id: "u-ana", parent_user_id: "u-q", parent: sam },
  });
  h.mail
    .mockResolvedValueOnce({ data: { id: "m1" }, error: null })
    .mockRejectedValue(new Error("socket hang up"));
  expect((await press()).ok).toBe(true);
  const kept = h.db.tables.status_email_log.find((r) => r.status === "missed");
  expect(kept).toMatchObject({ recipient_emails: ["sam@example.com"] });
  expect([homework().length, pay(), marked()]).toEqual([2, "pending", true]);
});
