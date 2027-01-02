import { beforeEach, describe, expect, it, vi } from "vitest";

/** The database hands over 1,000 rows at the most and refuses an address with too many ids in it, and says
 *  neither. Every number and list below is for a launch day, with more than that. Invented people. */
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  rpc: {} as Record<string, unknown[]>,
  down: null as string | null,
  /** The most ids one read asked for. */
  mostIds: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase(m.tables, { fails: (table) => table === m.down }).client as unknown as {
    from: (t: string) => { in: (c: string, v: unknown[]) => unknown };
  };
  const from = (t: string) => {
    const q = db.from(t);
    const was = q.in;
    q.in = (c, v) => {
      m.mostIds = Math.max(m.mostIds, v.length);
      return was(c, v);
    };
    return q;
  };
  const rpc = async (name: string) => ({ data: m.rpc[name] ?? [], error: null });
  return { createAdminClient: () => ({ ...db, from, rpc }) };
});
vi.mock("@/lib/admin/money/load", async (orig) => ({
  ...(await orig<typeof import("@/lib/admin/money/load")>()),
  loadRevenueOrNull: async () => ({ subs: [], purchases: [], refunds: [] }),
}));
vi.mock("@/lib/admin/money/made-up", async (orig) => ({
  ...(await orig<typeof import("@/lib/admin/money/made-up")>()),
  // the same pattern, without the escape the real database needs
  REAL_SIGN_IN: ["clerk_id", "user_%"],
}));
vi.mock("./answers-per-day", () => ({ answersPerDay: async () => new Map() }));
vi.mock("@/lib/observability/jobs", () => ({ jobsInTrouble: async () => [] }));
vi.mock("@/lib/portal/exam-scores", () => ({ loadScoredExams: async () => new Map() }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/ai/switches", () => ({ readSwitches: async () => null }));

import { doubtedAnswers } from "./ai";
import { didSince } from "./activity";
import { loadReports } from "./bank";
import { loadGuaranteed } from "./claims";
import { listClasses } from "./classes";
import { DAY_LISTS, loadDays } from "./days";
import { heldInAll } from "./held";
import { loadNeeds } from "./needs";
import { followUps, schoolTimes } from "./needs-dates";
import { payments } from "./needs-payments";
import { paymentsToMove } from "./needs-renewals";
import { applications, broken, chats, tutors } from "./needs-work";
import { openClasses } from "./people";
import { waitingForTutor } from "./private";
import { loadRemixes } from "./remixes";
import { schoolCounts } from "./school-counts";
import { loadStartsToSet } from "./start-choices";
import { seatsToPlace } from "./to-place";
import { loadWaiting } from "./waiting";
import { isToSet, loadWorkshops, workshopsToSet } from "./workshops";

const NOW = Date.parse("2027-01-10T18:00:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
const many = <T>(n: number, one: (i: number) => T) => Array.from({ length: n }, (_, i) => one(i));
const pad = (i: number) => String(i).padStart(5, "0");
const person = (i: number, over: Record<string, unknown> = {}) => ({
  id: `u${pad(i)}`,
  clerk_id: `user_${pad(i)}`,
  first_name: `Invented${i}`,
  last_name: "Person",
  email: `p${i}@example.test`,
  role: "student",
  created_at: "2026-10-01T00:00:00Z",
  ...over,
});

beforeEach(() => {
  for (const k of Object.keys(m.tables)) delete m.tables[k];
  for (const k of Object.keys(m.rpc)) delete m.rpc[k];
  m.down = null;
  m.mostIds = 0;
});

describe("Schools", () => {
  beforeEach(() => {
    m.tables.school_seats = many(2007, (i) => ({
      id: pad(i),
      school_id: i < 1969 ? "big" : "small",
      removed_at: null,
    }));
    m.tables.school_classes = many(1110, (i) => ({
      id: pad(i),
      school_id: "big",
      // ten of them closed: they are not among the school's classes
      archived_at: i < 1100 ? null : ago(0),
    }));
  });
  it("counts every seat and class, and the last school's own", async () => {
    const c = (await schoolCounts())!;
    expect([c.seatsOf("big"), c.seatsOf("small"), c.classesOf("big")]).toEqual([1969, 38, 1100]);
  });
  it("is null when the seats could not be read, never 0", async () => {
    m.down = "school_seats";
    expect(await schoolCounts()).toBeNull();
  });
  it("counts every student of the schools whose time is ending", async () => {
    m.tables.schools = many(260, (i) => ({
      id: i === 0 ? "big" : `s${i}`,
      name: `School ${i}`,
      billing_status: "free_year",
      free_until: "2027-01-15",
      contact_email: null,
      updated_at: ago(0),
    }));
    const big = (await schoolTimes(NOW)).find((n) => n.id.startsWith("term:big"));
    expect(big).toMatchObject({ facts: expect.arrayContaining([["Students", "1969"]]) });
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
});

describe("Today, a day at a time", () => {
  it("says how many joined and asked, past a thousand, and lists the newest", async () => {
    m.tables.users = many(1500, (i) => person(i, { created_at: ago(i / 10) }));
    m.tables.marketing_leads = many(1200, (i) => ({
      id: pad(i),
      email: `l${i}@example.test`,
      name: null,
      source: "newsletter",
      updated_at: ago(i / 10),
    }));
    const days = await loadDays(NOW);
    const today = days.at(-1)!;
    expect(today.people).toBe(1500);
    expect(today.all).toBe(2700);
    expect(today.items).toHaveLength(DAY_LISTS);
    expect(days.at(-2)).toMatchObject({ people: 0, all: 0 });
  });
  it("tells two who asked under one name apart by their email", async () => {
    m.tables.marketing_leads = ["a@example.test", "b@example.test"].map((email, i) => ({
      id: pad(i),
      email,
      name: "Vera Onecall",
      source: "private",
      updated_at: ago(i),
    }));
    expect((await loadDays(NOW)).at(-1)!.items.map((x) => x.title)).toEqual([
      "Vera Onecall, a@example.test",
      "Vera Onecall, b@example.test",
    ]);
  });
  it("puts each person on their own Central day", async () => {
    m.tables.users = [
      person(1, { created_at: "2027-01-10T05:59:00Z" }),
      person(2, { created_at: "2027-01-10T06:00:00Z" }),
    ];
    const days = await loadDays(NOW);
    expect(days.slice(-2).map((d) => [d.key, d.people])).toEqual([
      ["2027-01-09", 1],
      ["2027-01-10", 1],
    ]);
  });
  it("counts every session", async () => {
    m.tables.bookings = many(1300, (i) => ({
      id: pad(i),
      student_id: "u00001",
      tutor_id: null,
      cohort_id: null,
      status: "completed",
      scheduled_start: ago(1),
    }));
    expect((await loadDays(NOW)).at(-1)).toMatchObject({ sessions: 1300, all: 1300 });
  });
  it("says what was not read, never 0", async () => {
    m.down = "users";
    expect((await loadDays(NOW)).at(-1)!.people).toBeNull();
    m.down = "bookings";
    expect((await loadDays(NOW)).at(-1)!.sessions).toBeNull();
  });
  it("keeps everything he settled", async () => {
    m.tables.admin_activity = many(1200, (i) => ({ id: pad(i), at: ago(i / 10), words: "Done" }));
    expect(await didSince(ago(1000))).toHaveLength(1200);
  });
});

describe("the small numbers", () => {
  it("count every message, call, failure and remix that waits", async () => {
    m.tables.family_messages = many(1300, (i) => ({
      id: pad(i),
      parent_user_id: `p${i}`,
      student_user_id: `s${i}`,
      author_role: "parent",
      status: "open",
      created_at: ago(10),
    }));
    m.tables.marketing_leads = many(1250, (i) => ({
      id: pad(i),
      source: "private",
      updated_at: ago(10),
    }));
    m.tables.failed_emails = many(600, (i) => ({
      id: `e${pad(i)}`,
      given_up_at: ago(10),
      succeeded_at: null,
    }));
    m.tables.webhook_events = many(1100, (i) => ({
      id: `h${pad(i)}`,
      error_message: "down",
      processed: false,
      received_at: ago(10),
    }));
    m.tables.question_remixes = many(260, (i) => ({
      id: `r${pad(i)}`,
      status: "pulled",
      created_at: ago(10),
    }));
    m.tables.question_remix_tries = many(260, (i) => ({
      remix_id: `r${pad(i)}`,
      student_id: "user_1",
      problem: "Two right answers",
    }));
    expect(await loadWaiting(NOW)).toMatchObject({
      messages: 1300,
      newLeads: 1250,
      broken: 1700,
      remixes: 260,
    });
  });
  it("are null when they could not be read", async () => {
    m.down = "family_messages";
    expect((await loadWaiting(NOW)).messages).toBeNull();
    m.down = "marketing_leads";
    expect((await loadWaiting(NOW)).newLeads).toBeNull();
  });
  it("count every held message", async () => {
    m.tables.chat_messages = many(70, (i) => ({ id: pad(i), moderation_status: "flagged" }));
    m.tables.direct_messages = many(1030, (i) => ({ id: pad(i), moderation_status: "flagged" }));
    expect(await heldInAll(false)).toBe(1100);
    m.down = "direct_messages";
    expect(await heldInAll(false)).toBeNull();
  });
});

describe("what waits on him on Today", () => {
  it("lists every call, reported question and reported remix", async () => {
    m.tables.marketing_leads = many(1250, (i) => ({
      id: pad(i),
      email: `l${i}@example.test`,
      name: "Invented",
      source: "private",
      details: null,
      updated_at: ago(10),
    }));
    m.tables.flagged_questions = many(270, (i) => ({
      id: pad(i),
      question_id: `q${i}`,
      flag_note: null,
      resolved: false,
      created_at: ago(10),
    }));
    m.tables.question_remixes = many(270, (i) => ({ id: `r${pad(i)}`, status: "pulled" }));
    m.tables.question_remix_tries = many(270, (i) => ({
      remix_id: `r${pad(i)}`,
      student_id: "user_1",
      problem: "Two right answers",
      given_at: ago(10),
    }));
    m.tables.quiz_questions = [
      {
        id: m.tables.flagged_questions[0].question_id,
        question_text: "If $x^2 = 9$, what is $x$?",
      },
    ];
    // more reports and claims than their own stores hand over
    m.tables.score_reports = many(263, (i) => ({
      id: pad(i),
      kind: "before",
      review_verdict: null,
      reviewed_at: null,
      storage_path: "x",
      created_at: ago(10),
    }));
    const { list, beyond } = await loadNeeds(NOW);
    const listed = list.filter((n) => n.kind === "score").length;
    expect(listed + beyond!.find((b) => b.kind === "score")!.n).toBe(263);
    expect(list.filter((n) => n.kind === "question").map((n) => n.title)).toContain(
      "If x² = 9, what is x?"
    );
    const of = (kind: string) => list.filter((n) => n.kind === kind).length;
    expect([of("call"), of("question"), of("remix")]).toEqual([1250, 270, 270]);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("lists every alert about a payment, a few hundred ids at a time", async () => {
    m.tables.webhook_events = many(1100, (i) => ({
      id: pad(i),
      source: "billing-alert",
      external_event_id: `x${i}`,
      processed: false,
      event_type: "bank-failed",
      received_at: ago(10),
      raw_payload: { subject: "Bank payment FAILED", lines: [`p${i}@example.test`] },
    }));
    expect(await payments()).toHaveLength(1100);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("reads the payments to move a few hundred ids at a time", async () => {
    m.tables.pro_guarantee_claims = many(1100, (i) => ({
      id: pad(i),
      student_clerk_id: `user_${pad(i)}`,
      decided_at: ago(10),
      status: "paid",
      remedy: "pro-months",
    }));
    await paymentsToMove(NOW);
    expect(m.mostIds).toBeGreaterThan(0);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("lists every follow-up that is due", async () => {
    m.tables.crm_tasks = many(450, (i) => ({
      id: pad(i),
      contact_key: `p${i}@example.test`,
      title: "Call",
      due_on: "2027-01-09",
      done_at: null,
    }));
    expect(await followUps(NOW)).toHaveLength(450);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("lists every held message, application, failure and doubted answer", async () => {
    m.tables.chat_messages = many(130, (i) => ({
      id: pad(i),
      sender_id: "u00001",
      content: "Hi",
      moderation_status: "flagged",
      keyword_flagged: false,
      created_at: ago(10),
    }));
    m.tables.tutor_applications = many(121, (i) => ({
      id: pad(i),
      name: "Invented",
      email: "a@example.test",
      status: "new",
      submitted_at: ago(10),
    }));
    m.tables.failed_emails = many(1100, (i) => ({
      id: pad(i),
      kind: "booking_confirmation",
      given_up_at: ago(10),
      succeeded_at: null,
      payload: {},
    }));
    m.tables.ai_answer_reports = many(140, (i) => ({
      id: pad(i),
      question_id: "q",
      state: "waiting",
      asked: "Why?",
      reply: "So.",
      created_at: ago(10),
    }));
    const all = await Promise.all([chats(), applications(), broken(), doubtedAnswers()]);
    expect(all.map((x) => x.length)).toEqual([130, 121, 1100, 140]);
  });
  it("names every tutor with no calendar", async () => {
    m.tables.users = many(260, (i) => person(i, { role: "tutor" }));
    m.tables.tutor_assignments = many(1300, (i) => ({
      id: pad(i),
      tutor_user_id: `u${pad(i % 260)}`,
      student_user_id: `s${i}`,
      started_at: ago(10),
      ended_at: null,
    }));
    expect((await tutors(NOW)).length).toBe(260);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
});

describe("Questions", () => {
  it("lists every report a student sent", async () => {
    m.tables.flagged_questions = many(1270, (i) => ({
      id: pad(i),
      question_id: `q${i}`,
      flag_note: null,
      student_id: `user_${i}`,
      resolved: false,
      created_at: ago(i),
    }));
    m.tables.generated_question_reports = many(130, (i) => ({
      id: pad(i),
      question_id: `g${i}`,
      reason: "Wrong",
      created_at: ago(i),
    }));
    const all = (await loadReports())!;
    expect(all.filter((r) => r.kind === "student")).toHaveLength(1270);
    expect(all.filter((r) => r.kind === "generated")).toHaveLength(130);
    m.down = "flagged_questions";
    expect(await loadReports()).toBeNull();
  });
  it("counts every try of a remix, and lists an old one that was reported or taken out", async () => {
    m.tables.question_remixes = many(300, (i) => ({
      id: `r${pad(i)}`,
      seq: i,
      source_question_id: "q",
      skill72: "m-lines",
      asked_by: "user_00001",
      status: i === 0 ? "pulled" : "ready",
      question: { question_text: "2+2?" },
      created_at: "2026-10-01T00:00:00Z",
    }));
    const tried = (remix: number, student: number, problem: string | null = null) => ({
      remix_id: `r${pad(remix)}`,
      student_id: `user_${pad(student)}`,
      is_correct: true,
      answer: "4",
      problem,
      given_at: "2026-10-01T00:00:00Z",
    });
    m.tables.question_remix_tries = [
      ...many(1400, (i) => tried(299, i)),
      tried(1, 1, "Two right answers"),
    ];
    const all = (await loadRemixes(NOW))!;
    expect(all.all).toBe(300);
    expect(all.list.filter((r) => r.latest)).toHaveLength(60);
    expect(all.list.filter((r) => !r.latest).map((r) => r.id)).toEqual(["r00001", "r00000"]);
    expect(all.list[0]).toMatchObject({ id: "r00299", answered: 1400, right: 1400 });
  });
});

describe("Classes and plans", () => {
  it("count every member and session of a class", async () => {
    m.tables.cohorts = ["a", "b"].map((id) => ({
      id,
      name: id,
      status: "active",
      max_size: 6,
      archived_at: null,
      created_at: ago(10),
    }));
    m.tables.cohort_members = many(1106, (i) => ({
      cohort_id: i < 1100 ? "a" : "b",
      user_id: pad(i),
      left_at: null,
    }));
    m.tables.sessions = many(1108, (i) => ({
      id: pad(i),
      cohort_id: i < 1100 ? "a" : "b",
      scheduled_start: ago(10),
      status: "completed",
    }));
    expect((await listClasses(NOW)).find((c) => c.id === "b")).toMatchObject({
      filled: 6,
      total: 8,
    });
    expect((await openClasses()).find((c) => c.id === "b")!.filled).toBe(6);
  });
  it("lists every seat to place", async () => {
    m.tables.users = many(1100, (i) => person(i, { sat_test_date: "2027-06-05" }));
    m.tables.seat_reservations = many(1100, (i) => ({
      id: pad(i),
      status: "paid",
      clerk_user_id: `user_${pad(i)}`,
      paid_at: ago(10),
    }));
    expect(await seatsToPlace(new Date(NOW))).toHaveLength(1100);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("lists every Private student with no tutor, and every guaranteed one", async () => {
    m.tables.users = many(1100, (i) => person(i));
    m.tables.plan_grants = many(1100, (i) => ({
      id: pad(i),
      user_id: `user_${pad(i)}`,
      plan_id: "private-10",
      created_at: ago(10),
      revoked_at: null,
    }));
    expect(await waitingForTutor()).toHaveLength(1100);
    expect(await loadGuaranteed()).toHaveLength(1100);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("names every student whose start waits", async () => {
    m.tables.users = many(300, (i) => person(i));
    m.rpc.guarantee_needs_start = many(300, (i) => ({
      student_clerk_id: `user_${pad(i)}`,
      reservation_id: null,
      why: "voided",
      since: ago(10),
    }));
    expect((await loadStartsToSet())!.at(-1)!.name).toBe("Invented299 Person");
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
});

describe("Workshops", () => {
  const event = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    title: "Invented",
    kind: "workshop",
    host_user_id: "u00001",
    join_url: "https://example.test",
    cancelled_at: null,
    series_key: null,
    starts_at: new Date(NOW + 86_400_000).toISOString(),
    ends_at: new Date(NOW + 90_000_000).toISOString(),
    ...over,
  });
  beforeEach(() => {
    m.tables.users = many(1500, (i) => person(i));
    m.tables.live_events = [event("set"), event("bare", { join_url: null })];
    m.tables.live_event_rsvps = ["set", "bare"].flatMap((event_id) =>
      many(1500, (i) => ({ event_id, user_id: `u${pad(i)}`, created_at: ago(i) }))
    );
  });
  it("count everyone who signed up, each by name", async () => {
    const set = (await loadWorkshops(NOW))!.ahead.find((w) => w.id === "set")!;
    expect(set.people).toHaveLength(1500);
    expect(set.people.every((p) => p.name.startsWith("Invented"))).toBe(true);
    expect(m.mostIds).toBeLessThanOrEqual(200);
  });
  it("are not shown as empty when who signed up could not be read", async () => {
    m.down = "live_event_rsvps";
    expect(await loadWorkshops(NOW)).toBeNull();
  });
  it("lists every one that is coming, past the sixtieth", async () => {
    m.tables.live_events = many(75, (i) => ({
      id: pad(i),
      kind: "workshop",
      starts_at: ago(-24 * (i + 1)),
      ends_at: ago(-24 * (i + 1) - 1),
    }));
    const ids = new Set((await loadWorkshops(NOW))!.ahead.map((w) => w.id));
    expect(Array.from({ length: 75 }, (_, i) => pad(i)).filter((id) => !ids.has(id))).toEqual([]);
  });
  it("still to set: the same count, without reading the others'", async () => {
    const { list } = await workshopsToSet(NOW);
    expect(list.find((w) => w.id === "bare")!.people).toHaveLength(1500);
    expect(list.some((w) => w.id === "set")).toBe(false);
    // what the page says it is, beside the menu's number
    const { ahead } = (await loadWorkshops(NOW))!;
    expect(ahead.filter((w) => isToSet(w, NOW)).map((w) => w.id)).toEqual(list.map((w) => w.id));
  });
});
