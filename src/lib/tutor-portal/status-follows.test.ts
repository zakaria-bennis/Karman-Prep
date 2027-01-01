// A status not sent yet, opened again: what nobody edited follows the homework and the next session as they
// are now, the tutor's own words stand with the homework set for the day they give, and a session ended
// early is not promised as the next one. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown, view: vi.fn(), write: vi.fn() }));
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
vi.mock("./zoom", () => ({ pullZoomTranscript: async () => false }));
vi.mock("./status-ai", () => ({ writeStatus: h.write }));
vi.mock("./ai", () => ({ askModel: async () => null }));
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
    next: { id: "b2", at: iso(48) },
    student: { sittings: [], days: 0 },
    ...more,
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
  status: "scheduled",
  scheduled_start: at,
  recap_email_sent: false,
  status_pending: null,
  status_pending_at: null,
  ...more,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  h.write.mockResolvedValue(null);
  h.client = memorySupabase({
    users: [{ id: "u-ana", clerk_id: "c-ana", first_name: "Ana", time_zone: "Europe/London" }],
    bookings: [
      booking("b1", iso(-2)),
      booking("off", iso(30), { status: "cancelled" }),
      booking("b2", iso(48)),
    ],
    session_transcripts: [],
    parent_student_links: [],
    tutor_settings: [],
  }).client;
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
      next: { id: "b2", at: iso(72) },
    });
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
    const text = (await open())!.text + "\nPS: a good week.";
    await keepEdits("b1", { subject: "Ana Status (1/12)", text, picks: ["Percentages"] });
    view({ next: { id: "b2", at: iso(72) } });
    const now = await open();
    expect(now?.text).toBe(text);
    expect(now?.due).toBe("2027-01-14");
  });

  it("have a day that has passed put right", async () => {
    const text = (await open())!.text;
    await keepEdits("b1", { subject: "Ana Status (1/12)", text, picks: ["Percentages"] });
    vi.setSystemTime(NOW + 72 * H);
    view({ next: { id: "b2", at: iso(96) } });
    const now = await open();
    expect(now?.due).toBe("2027-01-16");
    expect(now?.text).toContain("due Saturday, January 16");
  });
});

it("a session ended before its hour is over is not promised as the next one", async () => {
  view({ next: { id: "b1", at: iso(-0.5) } });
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
