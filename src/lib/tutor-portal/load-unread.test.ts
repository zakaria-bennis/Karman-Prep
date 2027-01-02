// The tutor portal when a read fails: it is asked once more, then the page says it didn't load, never "No students
// yet" or an empty Schedule. Attendance that could not be read is never asked for again, since taking it again would
// write the absences over. And a class with no meeting of its own opens on its tutor's own link. Invented rows only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { memorySupabase } from "@/test/memory-supabase";
import type { TutorCaller } from "./access";

const m = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  overview: vi.fn(),
  checkout: vi.fn(),
  kids: ["c_kid"],
  tables: {} as Record<string, Record<string, unknown>[]>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { checkout: { sessions: { retrieve: m.checkout } } },
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("@/lib/supabase/queries/tutor", () => ({
  fetchTutorScope: async () => ({
    cohorts: [{ id: "class-1", name: "Tuesday", status: "active" }],
    studentClerkIds: m.kids,
    tutorUserId: "tutor-1",
  }),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ getAffiliateOverview: m.overview }));
vi.mock("@/lib/tutor-pay/setting", () => ({ payNeedsApproval: async () => false }));
vi.mock("./findings-server", () => ({ classMembersFindings: async () => [] }));

import { chatNews } from "./chat-news";
import { loadClassView } from "./class";
import { loadTutorData } from "./load";
import { tasksOf } from "./tasks";
import { closedClassStudents } from "./unread-chats";

const now = Date.now();
const at = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
const LINK = "https://zoom.example/my/room";
const caller = (kind: TutorCaller["kind"]): TutorCaller => ({
  clerkId: "c_tutor",
  userId: "tutor-1",
  role: kind === "staff" ? "tutor" : "affiliate_tutor",
  kind,
  first: "Tutor",
  name: "Tutor",
  email: null,
  readOnly: false,
  zone: "America/Chicago",
});
const held = (id: string, hours: number) => ({
  id,
  cohort_id: "class-1",
  tutor_id: "tutor-1",
  scheduled_start: at(hours),
  scheduled_end: at(hours + 1),
  duration_minutes: 60,
  zoom_join_url: null,
  status: hours < 0 ? "completed" : "scheduled",
  recap_email_sent: false,
  payout_status: "not_eligible",
});

/** The tutor's own rows; `down` fails that many times. */
function world(down: string | null = null, times = Infinity) {
  let failed = 0;
  m.tables = {
    users: [
      { id: "tutor-1", clerk_id: "c_tutor", role: "tutor", first_name: "Tutor" },
      {
        id: "kid-1",
        clerk_id: "c_kid",
        role: "student",
        first_name: "Kid",
        created_at: at(-900),
      },
    ],
    cohorts: [{ id: "class-1", name: "Tuesday", status: "active" }],
    cohort_members: [
      { cohort_id: "class-1", user_id: "kid-1", left_at: null, joined_at: at(-900) },
    ],
    sessions: [held("past", -48), held("next", 24)],
    class_attendance: [{ session_id: "past", student_user_id: "kid-1", present: false }],
    bookings: [],
    tutor_settings: [{ tutor_user_id: "tutor-1", zoom_link: LINK }],
    tutor_own_sessions: [
      {
        id: "own-1",
        tutor_user_id: "tutor-1",
        student_user_id: "kid-1",
        starts_at: at(3),
        minutes: 60,
        join_url: null,
        canceled_at: null,
      },
    ],
  };
  m.db = memorySupabase(m.tables, { fails: (table) => table === down && failed++ < times });
}

it("keeps a class they taught and no longer lead in Pay, with where it stands, and nowhere else", async () => {
  world();
  m.tables.cohorts.push({ id: "class-2", name: "March", tier: "small_group", tutor_user_id: "t2" });
  m.tables.sessions.push(
    { ...held("mine", -72), cohort_id: "class-2" },
    { ...held("theirs", -96), cohort_id: "class-2", tutor_id: "t2" },
    { ...held("said", -120), cohort_id: "class-2", held_at: at(-119) }
  );
  m.tables.tutor_pay_settings = [{ id: true, classes_from: at(-900) }];
  m.tables.sessions.push(held("asked", -30));
  m.tables.room_outcomes = [
    { id: "o2", session_id: "asked", student_user_id: null, outcome: "unclear", settled_at: null },
    { id: "o", session_id: "mine", student_user_id: null, outcome: "unclear", settled_at: null },
  ];
  const data = await loadTutorData(caller("staff"), now);
  const rows = data.pay!.rows.filter((r) => r.who === "March");
  expect(rows.map((r) => [r.id, r.why])).toEqual([
    ["mine", "An admin is checking this"],
    ["said", "No rate yet, ask an admin"],
  ]);
  expect(data.classes.map((c) => c.id)).toEqual(["class-1"]);
  expect(data.sessions.some((s) => s.id === "mine")).toBe(false);
  // one of their own says it on the Schedule too
  expect(data.sessions.find((s) => s.id === "asked")?.stand).toBe("checking");
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.overview.mockReset().mockResolvedValue({
    students: [{ student: { id: "kid-1" }, link: { redeemedAt: at(-900) } }],
    seats: { used: 1, limit: 25 },
    code: "ABC",
    access: "active",
    subscription: null,
  });
});
afterEach(() => void vi.restoreAllMocks());

describe("a Karman tutor", () => {
  it.each(["users", "cohort_members", "bookings", "sessions"])(
    "a failed read of %s is asked again, then told",
    async (table) => {
      world(table, 1);
      const data = await loadTutorData(caller("staff"), now);
      expect(data.students.map((s) => [s.id, s.track])).toEqual([["kid-1", "cohort"]]);
      expect(data.sessions.map((s) => s.id)).toEqual(["past", "next"]);
      world(table);
      await expect(loadTutorData(caller("staff"), now)).rejects.toBeTruthy();
    }
  );

  it("a student with no name on file is Student, in an open class and in a closed one", async () => {
    world();
    const nobody = { first_name: null, last_name: null, email: "kid.account@example.invalid" };
    Object.assign(m.tables.users[1], nobody);
    const data = await loadTutorData(caller("staff"), now);
    expect(data.students[0]).toMatchObject({ name: "Student", first: "Student" });
    Object.assign(m.tables.cohorts[0], { tutor_user_id: "tutor-1", archived_at: at(-1) });
    expect(await closedClassStudents("tutor-1", [])).toMatchObject([
      { name: "Student", first: "Student" },
    ]);
  });

  it("attendance that did not load is not said to be missing, and the rest of the portal opens", async () => {
    world("class_attendance");
    const data = await loadTutorData(caller("staff"), now);
    expect(data.students).toHaveLength(1);
    expect(data.sessions.every((s) => !s.stand)).toBe(true);
    // on the class's own page nobody is shown as missing over what was not read
    await expect(loadClassView("class-1", "tutor-1", now)).rejects.toBeTruthy();
  });
});

describe("what students wrote, on the tutor's Today", () => {
  const seat = (user_id: string) => ({
    cohort_id: "class-1",
    user_id,
    left_at: null,
    joined_at: at(-900),
  });
  /** Three students who wrote: one with no purchase, one whose purchase only Stripe can tell of, one refunded. */
  const wrote = (down: string | null = null) => {
    world();
    const tables = m.tables;
    const kid = (n: number) => ({ ...tables.users[1], id: `kid-${n}`, clerk_id: `c_kid${n}` });
    const grant = (n: number) => ({
      user_id: `c_kid${n}`,
      plan_id: "cohort",
      source: "purchase",
      source_ref: `cs_test_today${n}`,
      expires_at: null,
      revoked_at: at(-24),
    });
    m.kids = ["c_kid", "c_kid2", "c_kid3"];
    m.db = memorySupabase(
      {
        ...tables,
        users: [...tables.users, kid(2), kid(3)],
        cohorts: [{ ...tables.cohorts[0], tutor_user_id: "tutor-1" }],
        cohort_members: ["kid-1", "kid-2", "kid-3"].map(seat),
        plan_grants: [grant(2), grant(3)],
        seat_reservations: [
          {
            id: "r",
            stripe_checkout_session_id: "cs_test_today3",
            status: "cancelled",
            updated_at: at(-24),
          },
        ],
        direct_messages: [1, 2, 3].map((n) => ({
          sender_id: `kid-${n}`,
          recipient_id: "tutor-1",
          content: `words ${n}`,
          question: null,
          cohort_id: "class-1",
          read_at: null,
          moderation_status: "approved",
          created_at: at(-n),
        })),
      },
      { fails: (table) => table === down }
    );
  };
  const said = async () =>
    Object.fromEntries(
      (await loadTutorData(caller("staff"), now)).unread.map((c) => [c.studentId, c.last])
    );
  afterEach(() => void (m.kids = ["c_kid"]));

  it("one purchase that cannot be read hides that student's words only; a closed chat is not listed", async () => {
    m.checkout.mockReset().mockRejectedValue(new Error("Stripe is down"));
    wrote();
    expect(await said()).toMatchObject({ "kid-1": "words 1", "kid-2": "New message" });
    expect(await said()).not.toHaveProperty("kid-3");
  });

  it("what is new in their class's chat is told of too, as Chat counts it", async () => {
    wrote();
    const t = m.db as unknown as { tables: Record<string, Record<string, unknown>[]> };
    t.tables.chat_channels = [
      { id: "room", cohort_id: "class-1", channel_type: "cohort_chat", display_name: "Tuesday" },
    ];
    const line = (sender_id: string, hours: number, message_type = "cohort_message") => ({
      ...{ channel_id: "room", sender_id, message_type, moderation_status: "approved" },
      ...{ created_at: at(hours), human_reviewed_at: null },
    });
    t.tables.chat_messages = [line("kid-1", -2), line("kid-1", -1), line("tutor-1", -0.5)];
    const { unreadClasses } = await loadTutorData(caller("staff"), now);
    expect(unreadClasses).toEqual([{ channelId: "room", kind: "class", count: 2, at: at(-1) }]);
  });

  it("a student still in a class that is closed is told of too, and so is their parent", async () => {
    wrote();
    m.kids = ["c_kid"];
    const t = m.db as unknown as { tables: Record<string, Record<string, unknown>[]> };
    t.tables.cohorts.push({ id: "class-old", tutor_user_id: "tutor-1", archived_at: at(-48) });
    const old = (n: number) => ({ ...seat(`kid-${n}`), cohort_id: "class-old" });
    t.tables.plan_grants.length = 0;
    t.tables.cohort_members = [seat("kid-1"), old(2), { ...old(3), left_at: at(-50) }];
    const parent = (n: number) => ({
      parent_user_id: `mom-${n}`,
      student_user_id: `kid-${n}`,
      parent: { first_name: `Mom ${n}`, last_name: null, email: null },
    });
    t.tables.parent_student_links = [parent(1), parent(2)];
    const data = await loadTutorData(caller("staff"), now);
    expect(data.students.map((s) => s.id)).toEqual(["kid-1"]);
    expect(data.unread.map((c) => [c.studentId, c.last])).toEqual([
      ["kid-1", "words 1"],
      ["kid-2", "words 2"],
    ]);
    const chats = tasksOf(data, now).filter((x) => x.kind === "chat");
    expect(chats.map((x) => x.student.clerkId)).toEqual(["c_kid", "c_kid2"]);
    // a parent of a closed class is listed once they have written
    expect(data.families?.map((f) => f.parentId)).toEqual(["mom-1"]);
    t.tables.tutor_parent_messages = [
      {
        id: "p1",
        parent_user_id: "mom-2",
        student_user_id: "kid-2",
        tutor_user_id: "tutor-1",
        author_role: "parent",
        kind: "message",
        body: "Thank you",
        read_at: null,
        settled_at: null,
        created_at: at(-1),
      },
    ];
    const again = await loadTutorData(caller("staff"), now);
    expect(again.families?.map((f) => [f.parentId, f.unread])).toEqual([
      ["mom-2", 1],
      ["mom-1", 0],
    ]);
  });

  it("one student with a great many messages does not hide another's", async () => {
    wrote();
    const t = m.db as unknown as { tables: Record<string, Record<string, unknown>[]> };
    t.tables.plan_grants.length = 0;
    const [one] = t.tables.direct_messages;
    for (let i = 0; i < 1200; i++)
      t.tables.direct_messages.push({ ...one, id: `m${i}`, created_at: at(-0.5) });
    const { unread } = await loadTutorData(caller("staff"), now);
    expect(unread.map((c) => [c.studentId, c.count])).toEqual([
      ["kid-1", 1201],
      ["kid-2", 1],
      ["kid-3", 1],
    ]);
  });

  it("when nothing can be checked, every message is still told of, with no words", async () => {
    wrote("plan_grants");
    const some = "New message";
    expect(await said()).toEqual({ "kid-1": some, "kid-2": some, "kid-3": some });
  });
});

describe("an outside tutor", () => {
  it("a failed read of the code's students or their sessions is told, never an empty roster", async () => {
    world();
    m.overview.mockRejectedValueOnce(new Error("timeout"));
    expect((await loadTutorData(caller("affiliate"), now)).sessions).toHaveLength(1);
    m.overview.mockRejectedValue(new Error("timeout"));
    await expect(loadTutorData(caller("affiliate"), now)).rejects.toThrow("timeout");
    m.overview.mockReset().mockResolvedValue(null);
    expect((await loadTutorData(caller("affiliate"), now)).students).toEqual([]);
  });

  it("whose plan is off gets the names on the code, and nothing of the students' work", async () => {
    world();
    Object.assign(m.tables.users[1], { last_name: "Test", sat_test_date: at(900).slice(0, 10) });
    m.tables.tutor_homework = [
      {
        student_user_id: "kid-1",
        assigned_by_user_id: "tutor-1",
        status: "assigned",
        due_on: at(-72).slice(0, 10),
        kind: "skill_practice",
        target_id: SKILLS72[0].id,
        created_at: at(-200),
      },
    ];
    m.tables.flagged_questions = [
      { id: "f1", question_id: "q1", student_id: "c_kid", resolved: false, created_at: at(-2) },
    ];
    const group = await m.overview();
    const on = await loadTutorData(caller("affiliate"), now);
    expect(on.students[0]).toMatchObject({ homeworkLate: 1, flags: 1, slip: "quiet" });
    expect(on.flags).toHaveLength(1);
    m.overview.mockResolvedValue({ ...group, access: "lapsed" });
    const off = await loadTutorData(caller("affiliate"), now);
    expect(off.flags).toEqual([]);
    expect(off.students).toEqual([
      {
        id: "kid-1",
        clerkId: "c_kid",
        name: "Kid Test",
        first: "Kid",
        track: "code",
        cohortId: null,
        predicted: null,
        week: 0,
        lastActive: null,
        flags: 0,
        homeworkOpen: 0,
        homeworkLate: 0,
        homework: "off",
        slip: null,
        slipFrom: null,
        away: null,
        nextAt: null,
        testDate: null,
      },
    ]);
    // their own Schedule stays
    expect(off.sessions.map((s) => [s.id, s.who])).toEqual([["own-1", "Kid Test"]]);
  });

  it("who joined just now is not slipping, though their account is old and quiet", async () => {
    world();
    const group = await m.overview();
    const link = { redeemedAt: at(0) };
    m.overview.mockResolvedValue({ ...group, students: [{ ...group.students[0], link }] });
    expect((await loadTutorData(caller("affiliate"), now)).students[0].slip).toBeNull();
    // the same for one who just joined a class
    Object.assign(m.tables.cohort_members[0], { joined_at: at(0) });
    m.tables.class_attendance = [];
    expect((await loadTutorData(caller("staff"), now)).students[0].slip).toBeNull();
    expect((await loadClassView("class-1", "tutor-1", now))?.members[0].slip).toBeNull();
  });

  it("does not show a failed read of their sessions as none", async () => {
    world("tutor_own_sessions");
    await expect(loadTutorData(caller("affiliate"), now)).rejects.toBeTruthy();
  });
});

it("a class with no meeting of its own opens on its tutor's link, for whoever looks", async () => {
  world();
  const view = await loadClassView("class-1", "an-admin", now);
  expect(view?.sessions.map((s) => s.joinUrl)).toEqual([LINK, LINK]);
  expect(view?.sessions[0].marks).toEqual({ "kid-1": false });
});

describe("a glance at a student", () => {
  const day = (days: number) => at(days * 24).slice(0, 10);
  const work = (kind: string, target_id: string) => ({
    student_user_id: "kid-1",
    status: "assigned",
    due_on: day(-73),
    kind,
    target_id,
    created_at: at(-80 * 24),
  });
  const ran = (id: string, scope: string) => ({
    id,
    student_id: "c_kid",
    kind: "skill",
    scope,
    started_at: at(-75 * 24),
    completed_at: at(-75 * 24),
  });

  it("homework finished months ago is still done", async () => {
    world();
    const [a, b] = SKILLS72;
    m.tables.tutor_homework = [a, b].map((k) => work("skill_practice", k.id));
    m.tables.quiz_runs = [ran("r1", `set72:${a.id}`), ran("r2", `set72:${b.id}`)];
    const [kid] = (await loadTutorData(caller("staff"), now)).students;
    expect(kid).toMatchObject({ homeworkOpen: 0, homeworkLate: 0, homework: "none" });
    expect(kid.slip).not.toBe("homework");
  });

  it("a Private student counts as quiet from the day they were given this tutor", async () => {
    world();
    const gave = (hours: number) => {
      m.tables.tutor_assignments = [
        {
          ...{ tutor_user_id: "tutor-1", student_user_id: "kid-1" },
          ...{ started_at: at(hours), ended_at: null },
        },
      ];
    };
    const slip = async () => (await loadTutorData(caller("staff"), now)).students[0].slip;
    Object.assign(m.tables, { cohorts: [], cohort_members: [], class_attendance: [] });
    gave(0);
    expect(await slip()).toBeNull();
    gave(-6 * 24);
    expect(await slip()).toBe("quiet");
    // in their class for long: having them alone too, from today, changes nothing
    world();
    m.tables.class_attendance = [];
    gave(0);
    expect(await slip()).toBe("quiet");
  });

  it("a student marked as away is not slipping on their class's page", async () => {
    world();
    expect((await loadClassView("class-1", "tutor-1", now))?.members[0].slip).toBe("quiet");
    m.tables.tutor_student_prefs = [
      { tutor_user_id: "tutor-1", student_user_id: "kid-1", away_until: day(9) },
    ];
    expect((await loadClassView("class-1", "tutor-1", now))?.members[0]).toMatchObject({
      slip: null,
      away: day(9),
    });
  });

  it("asks no status, and promises no pay, for a class kept as a student's own booking", async () => {
    world();
    const kept = (plan_tier: string) => ({
      ...held("b1", -30),
      ...{ cohort_id: null, student_id: "kid-1", session_id: null, plan_tier },
    });
    const first = async () => {
      const d = await loadTutorData(caller("staff"), now);
      return [d.sessions.some((s) => s.id === "b1"), d.pay?.rows.some((r) => r.id === "b1")];
    };
    m.tables.bookings = [kept("private")];
    expect(await first()).toEqual([true, true]);
    for (const tier of ["small_group", "group"]) {
      m.tables.bookings = [kept(tier)];
      expect(await first(), tier).toEqual([false, false]);
    }
  });

  it("a Private student who is in the class too is Private, and their missed classes still count", async () => {
    world();
    m.tables.bookings = [{ ...held("b1", 30), cohort_id: null, student_id: "kid-1" }];
    m.tables.sessions = [-48, -72, -96, -120].map((h, i) => held(`past${i}`, h));
    m.tables.class_attendance = m.tables.sessions.map((s) => ({
      session_id: s.id,
      student_user_id: "kid-1",
      present: false,
    }));
    const [kid] = (await loadTutorData(caller("staff"), now)).students;
    expect(kid).toMatchObject({ track: "private", cohortId: "class-1", slip: "classes" });
  });
});

it("what is new in the chats, read by itself, is what the whole portal says, and a failed read is no news", async () => {
  world();
  Object.assign(m.tables, {
    users: [
      ...m.tables.users,
      { id: "mum-1", clerk_id: "c_mum", role: "parent", first_name: "Mum" },
    ],
    parent_student_links: [
      { parent_user_id: "mum-1", student_user_id: "kid-1", parent: { first_name: "Mum" } },
    ],
    tutor_assignments: [{ student_user_id: "kid-1", tutor_user_id: "tutor-1", ended_at: null }],
    tutor_parent_messages: [
      {
        id: "p1",
        parent_user_id: "mum-1",
        student_user_id: "kid-1",
        tutor_user_id: "tutor-1",
        author_role: "parent",
        kind: "message",
        body: "Is class on Thursday?",
        read_at: null,
        settled_at: null,
        created_at: at(-1),
      },
    ],
    direct_messages: [
      {
        id: "d1",
        sender_id: "kid-1",
        recipient_id: "tutor-1",
        content: "Hi",
        read_at: null,
        moderation_status: "approved",
        created_at: at(-1),
      },
    ],
  });
  const { unread, unreadClasses, families } = await loadTutorData(caller("staff"), now);
  const news = await chatNews(caller("staff"));
  expect(news).toEqual({ unread, unreadClasses, families });
  expect(news.unread).toMatchObject([{ studentId: "kid-1", count: 1 }]);
  expect(news.families).toMatchObject([{ last: "Is class on Thursday?", unread: 1 }]);
  m.db = memorySupabase(m.tables, { fails: (table) => table === "tutor_parent_messages" });
  await expect(chatNews(caller("staff"))).rejects.toBeTruthy();
});
