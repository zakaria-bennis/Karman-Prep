// Which session a Zoom recording belongs to: a 1:1 session, a class, or nobody's when it cannot be told.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  read: vi.fn(async () => 1),
  draft: vi.fn(async () => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("./links", () => ({ linkReady: () => true, accessFor: async () => "token" }));
vi.mock("@/lib/student-memory/read-session", () => ({ readWaiting: m.read }));
vi.mock("./status-server", () => ({ draftForBooking: m.draft }));
vi.mock("./own-status", () => ({ writeOwnStatus: vi.fn() }));
vi.mock("./access", () => ({ tutorById: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: async (name: "keep_zoom_transcript", args: Row) => ({
      data: keepsTranscripts(() => m.tables)[name](args),
      error: null,
    }),
    from: (table: string) => {
      const tests: ((r: Row) => boolean)[] = [];
      const found = () => (m.tables[table] ?? []).filter((r) => tests.every((t) => t(r)));
      const q: Record<string, unknown> = {};
      q.select = q.limit = q.order = () => q;
      q.eq = (k: string, v: unknown) => (tests.push((r) => r[k] === v), q);
      q.neq = (k: string, v: unknown) => (tests.push((r) => r[k] !== v), q);
      q.is = (k: string) => (tests.push((r) => (r[k] ?? null) === null), q);
      q.in = (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q);
      q.gte = (k: string, v: string) => (tests.push((r) => String(r[k]) >= v), q);
      q.lte = (k: string, v: string) => (tests.push((r) => String(r[k]) <= v), q);
      q.not = (k: string, how: string, v: string | null) => (
        tests.push((r) =>
          how === "is"
            ? (r[k] ?? null) !== null
            : !String(v).slice(1, -1).split(",").includes(String(r[k]))
        ),
        q
      );
      q.maybeSingle = async () => ({ data: found()[0] ?? null, error: null });
      q.insert = async (r: Row) => {
        (m.tables[table] ??= []).push(r);
        return { error: null };
      };
      q.then = (done: (r: unknown) => unknown) =>
        Promise.resolve({ data: found(), error: null }).then(done);
      return q;
    },
  }),
}));
import { keepsTranscripts } from "@/test/zoom-stand-in";
import { onTranscriptReady } from "./zoom";
import { catchUpTranscripts } from "./zoom-catch-up";

const START = "2027-01-10T22:00:00.000Z";
const END = "2027-01-10T23:00:00.000Z";
const at = { scheduled_start: START, scheduled_end: END, tutor_id: "t", status: "completed" };
const own = { ...at, id: "b1", student_id: "u1", cohort_id: null };
const held = { ...at, id: "c1", cohort_id: "co" };
const ready = { hostId: "z", startTime: "2027-01-10T22:01:00Z" };
const kept = () => m.tables.session_transcripts;
/** Two hours after it ended. */
const LATER = Date.parse(END) + 2 * 3_600_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: LATER });
  m.tables = {
    tutor_settings: [{ tutor_user_id: "t", zoom_user_id: "z", zoom_connected_at: START }],
    bookings: [],
    sessions: [],
    session_transcripts: [],
  };
  const words = "Dana Reyes: The radius is half of the diameter, so it is six.";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "https://zoom.test/file"
        ? new Response(`WEBVTT\n\n1\n00:00:01.000 --> 00:00:09.000\n${words}\n`)
        : new Response(
            JSON.stringify({
              meetings: [
                {
                  uuid: "zz",
                  start_time: ready.startTime,
                  recording_files: [
                    { file_type: "TRANSCRIPT", download_url: "https://zoom.test/file" },
                  ],
                },
              ],
            })
          )
    )
  );
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("when Zoom says a transcript is ready", () => {
  it("keeps a 1:1 session's for its student", async () => {
    m.tables.bookings = [own];
    expect(await onTranscriptReady(ready)).toEqual({ tutorUserId: "t", bookingId: "b1" });
    expect(kept()).toMatchObject([{ student_user_id: "u1", booking_id: "b1" }]);
  });
  it("keeps a class's for the class, and for no one student", async () => {
    // a seat in the class is a booking as well, and is not taken for a 1:1 session
    m.tables.bookings = [{ ...own, cohort_id: "co" }];
    m.tables.sessions = [held];
    expect(await onTranscriptReady(ready)).toEqual({ tutorUserId: "t", bookingId: null });
    expect(kept()).toHaveLength(1);
    expect(kept()[0]).toMatchObject({ cohort_id: "co", session_id: "c1" });
    expect(kept()[0].student_user_id).toBeUndefined();
  });
  it("keeps nothing when it could be either, or belongs to no session", async () => {
    m.tables.bookings = [own];
    m.tables.sessions = [held];
    expect(await onTranscriptReady(ready)).toBeNull();
    m.tables.bookings = m.tables.sessions = [];
    expect(await onTranscriptReady(ready)).toBeNull();
    expect(await onTranscriptReady({ ...ready, hostId: "someone" })).toBeNull();
    expect(kept()).toHaveLength(0);
  });
});

describe("the hourly look", () => {
  it("fetches what Zoom never announced, reads it, then drafts the 1:1 status", async () => {
    m.tables.bookings = [own];
    expect(await catchUpTranscripts(LATER)).toEqual({
      ...{ sessions: 1, classes: 0, read: 1, written: 1 },
    });
    expect(m.draft).toHaveBeenCalledWith("t", "b1");
    expect(m.read.mock.invocationCallOrder[0]).toBeLessThan(m.draft.mock.invocationCallOrder[0]);
  });
  it("fetches a class's too, and drafts nothing for it", async () => {
    m.tables.sessions = [held];
    expect(await catchUpTranscripts(LATER)).toMatchObject({ sessions: 0, classes: 1 });
    expect(m.draft).not.toHaveBeenCalled();
  });
  it("asks Zoom nothing for one already kept, still going, canceled or missed", async () => {
    m.tables.bookings = [
      own,
      { ...own, id: "b2", status: "cancelled" },
      { ...own, id: "b3", status: "no_show" },
      { ...own, id: "b4", scheduled_end: new Date(LATER).toISOString() },
    ];
    m.tables.session_transcripts = [{ booking_id: "b1", source: "zoom" }];
    expect(await catchUpTranscripts(LATER)).toMatchObject({ sessions: 0, classes: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });
});
