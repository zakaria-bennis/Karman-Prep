// A status not sent yet, opened again: what nobody edited follows the homework and the next session as they
// are now, the tutor's own words stand with the homework set for the day they give, and a session ended
// early is not promised as the next one. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  view: vi.fn(),
  write: vi.fn(),
  zoom: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: false, FROM: "", resend: null }));
vi.mock("./links", () => ({
  linkReady: () => false,
  zoomOpenTo: () => false,
  sendFromLinkedMail: vi.fn(),
}));
vi.mock("./access", () => ({ tutorById: vi.fn(), mayTeach: async () => true }));
vi.mock("./student", () => ({ loadStudentView: h.view }));
vi.mock("./zoom", () => ({ pullZoomTranscript: h.zoom }));
vi.mock("./status-ai", () => ({ writeStatus: h.write }));
vi.mock("./ai", () => ({ askModel: async () => null, DRAFT_MS: 60_000 }));
vi.mock("@/lib/student-memory/store", () => ({ taughtIn: async () => [] }));
vi.mock("./status-facts", () => ({
  statusFacts: () => ({
    exam: null,
    done: [],
    open: [],
    week: null,
    improving: [],
    weak: [],
    habit: null,
    sat: null,
  }),
}));

import type { TutorCaller } from "./access";
import { buildStatusDraft, keepEdits } from "./status-server";
import { dueIn } from "./status";

const caller = { userId: "u-tutor", name: "Daniel Reed", zone: "America/Chicago" } as TutorCaller;
const H = 3_600_000;
const NOW = Date.parse("2027-01-12T22:30:00.000Z"); // a Tuesday, 4:30 PM in Chicago
const iso = (hours: number) => new Date(NOW + hours * H).toISOString();
const view = (more: object = {}) =>
  h.view.mockResolvedValue({
    first: "Ana",
    plan: [
      { skill: "Percentages", why: "", covered: true },
      { skill: "Verb forms", why: "", covered: true },
    ],
    homework: [],
    exam: null,
    student: { sittings: [], days: 0 },
    ...more,
  });
/** The tutor's words, kept from the page as it is open now. */
const keep = async (text: string) =>
  keepEdits("b1", {
    ...{ subject: "Ana Status (1/12)", text, picks: ["Percentages"] },
    next: (await open())!.next,
  });
const open = (start = iso(-2)) =>
  buildStatusDraft(
    caller,
    "b1",
    { studentId: "u-ana", start, end: new Date(Date.parse(start) + H).toISOString(), minutes: 60 },
    2
  );
const booking = (id: string, at: string, more: object = {}) => ({
  id,
  tutor_id: "u-tutor",
  student_id: "u-ana",
  cohort_id: null,
  plan_tier: "private",
  status: "scheduled",
  scheduled_start: at,
  scheduled_end: new Date(Date.parse(at) + H).toISOString(),
  recap_email_sent: false,
  status_pending: null,
  status_pending_at: null,
  ...more,
});

const move = (hours: number | null, id = "b2") => {
  const row = db.tables.bookings.find((b) => b.id === id)!;
  if (hours === null) row.status = "cancelled";
  else Object.assign(row, { scheduled_start: iso(hours), scheduled_end: iso(hours + 1) });
};
let db: ReturnType<typeof memorySupabase>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  h.write.mockResolvedValue(null);
  h.zoom.mockResolvedValue(false);
  db = memorySupabase({
    users: [{ id: "u-ana", clerk_id: "c-ana", first_name: "Ana", time_zone: "Europe/London" }],
    bookings: [
      booking("b1", iso(-2)),
      booking("off", iso(30), { status: "cancelled" }),
      booking("b2", iso(48)),
    ],
    session_transcripts: [],
    parent_student_links: [],
    tutor_settings: [],
  });
  h.client = db.client;
  view();
});

describe("a draft nobody edited", () => {
  it("names the homework there is to set and the day it is due, as they are now", async () => {
    const first = await open();
    expect(first?.text).toContain("Percentages and Verb Forms");
    expect(first?.text).toContain("due Thursday, January 14");
    // one set is assigned on another page, and the next session moves
    view({
      homework: [{ title: "Percentages", state: "ready" }],
    });
    move(72);
    const now = await open();
    expect(now?.picks.map((p) => p.skill)).toEqual(["Verb forms"]);
    expect(now?.due).toBe("2027-01-15");
    expect(now?.text).toContain(
      "a practice set on Verb Forms in the Karman portal, due Friday, January 15."
    );
    expect(now?.text).not.toContain("Percentages");
    expect(now?.text).toContain("The next session is scheduled for Friday, January 15");
    // and the rest of it is as it was written
    expect(now?.text).toContain("went back through two questions");
  });
});

describe("the tutor's own words", () => {
  it("stand, and the homework is due on the day they give", async () => {
    const text = ((await open())!.text + "\nPS: a good week.").replace(
      "due Thursday, January 14",
      "due Wednesday, January 13"
    );
    await keep(text);
    expect(await open()).toMatchObject({ text, changed: null });
    // also when the next session is moved
    move(72);
    expect(await open()).toMatchObject({
      text: text.replace("for Thursday, January 14", "for Friday, January 15"),
      changed: "The next session is now Friday, January 15, 10:30 to 11:30 PM.",
    });
  });

  it("name the next session there is now, and never one that was canceled", async () => {
    const text = (await open())!.text + "\nPS: a good week.";
    await keep(text);
    db.tables.bookings.push(booking("b3", iso(96)));
    move(null);
    const now = await open();
    expect(now?.text).toBe(text.replaceAll("Thursday, January 14", "Saturday, January 16"));
    expect(now).toMatchObject({ next: { id: "b3" }, edited: true });
    move(null, "b3");
    const none = await open();
    expect(none?.text).not.toMatch(/January 14|is scheduled/);
    expect(none?.text).toMatch(/due Tuesday, January 19[^]*PS: a good week\.$/);
    expect(none).toMatchObject({ next: null, changed: expect.stringMatching(/no next session/) });
  });

  it("stay whole when the sentence of the next session is theirs, whatever becomes of it", async () => {
    const text = (await open())!.text.replace(" PM.\n", " PM, and please call me at 6 PM.\n");
    await keep(text);
    for (const hours of [72, null]) {
      move(hours);
      expect(await open()).toMatchObject({ text, changed: expect.any(String) });
    }
  });

  it("have a day that has passed put right, and the tutor is told", async () => {
    const text = (await open())!.text;
    await keep(text);
    vi.setSystemTime(NOW + 72 * H);
    move(96);
    const now = await open();
    expect(dueIn(now!.text, "2027-01-15")).toBe("2027-01-16");
    expect(now?.text).toContain("due Saturday, January 16");
    expect(now?.changed).toContain("The homework is now due Saturday, January 16.");
  });
});

it("a session ended before its hour is over is not promised as the next one", async () => {
  Object.assign(db.tables.bookings[0], booking("b1", iso(-0.5)));
  const now = await open(iso(-0.5));
  expect(now?.text).toContain("The next session is scheduled for Thursday, January 14");
  expect(now?.due).toBe("2027-01-14");
});

it("says which time zone its times are told in, and when its session was", async () => {
  expect(await open()).toMatchObject({ familyZone: "Europe/London", start: iso(-2) });
});

it("says how long it really was when the tutor ended it early, also in a draft written before", async () => {
  const ends: Record<string, unknown>[] = [];
  const db = h.client as ReturnType<typeof memorySupabase>["client"];
  const from = db.from.bind(db);
  const kept = memorySupabase({ session_ends: ends }).client;
  db.from = ((t: string) => (t === "session_ends" ? kept.from(t) : from(t))) as never;
  const lasted = async () => (await open())!.text.split("\n")[2];
  expect(await lasted()).toBe("8:30–9:30 PM (1 hour)");
  ends.push({ booking_id: "b1", ended_at: new Date(NOW - 1.5 * H + 40_000).toISOString() });
  expect(await lasted()).toBe("8:30–9 PM (30 minutes)");
  // opened again, and ended later
  ends[0].ended_at = iso(-1.25);
  expect(await lasted()).toBe("8:30–9:15 PM (45 minutes)");
});

it("opens without Zoom's answer when that doesn't come, and gives the draft a minute in all", async () => {
  vi.useFakeTimers({ now: NOW });
  h.write.mockClear();
  h.zoom.mockReturnValue(new Promise(() => {}));
  const opened = open();
  await vi.advanceTimersByTimeAsync(6_000);
  expect(await opened).toMatchObject({ polished: false });
  expect(h.write.mock.calls[0][2]).toBe(NOW + 60_000);
});

it("does not call a session that has begun the next one", async () => {
  db.tables.bookings.push(booking("b3", iso(-0.5)));
  expect((await open())?.next?.id).toBe("b2");
  move(null);
  const last = await open();
  expect(last?.next).toBeNull();
  expect(last?.text).not.toContain("The next session is scheduled");
});

it("gives the tutor's own words, kept before it ended early, the hours it really had", async () => {
  await keep(`Hi Ms. Reed,\n\n${(await open())!.text}`);
  const row = db.tables.bookings.find((b) => b.id === "b1")!;
  row.status_pending_at = iso(-1.8);
  db.tables.session_ends = [{ booking_id: "b1", ended_at: iso(-1.5) }];
  const now = await open();
  expect(now?.text).toMatch(/^Hi Ms\. Reed,\n\nSession Duration\n\n8:30–9 PM .*\(30 minutes\)/);
  expect(now?.changed).toContain("The session's hours are now 8:30–9 PM");
  // kept since then, its hours are the tutor's
  row.status_pending_at = iso(-1);
  expect((await open())?.changed).toBeNull();
});
