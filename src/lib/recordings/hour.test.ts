// From Zoom to our own storage and out of it again, on made-up people: what is copied, when Zoom's copy may go,
// when ours goes, who may open one, and what the founder is told.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown, store: null as unknown, me: "c-s1" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({ env: { RECORDINGS: h.store } }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: h.me }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId, isImpersonating: false }),
}));

import { openRecordingAction } from "./actions";
import { copiesOf, removeRecordings } from "./erase";
import { recordingsHour } from "./hour";
import { recordingViews, troubles } from "./read";

type Row = Record<string, unknown>;
const HOUR = 3_600_000;
const START = Date.parse("2027-01-05T22:00:00Z");
const at = (m: number) => new Date(START + m * 60_000).toISOString();
const LATER = START + 3 * HOUR;
const ID = "11111111-2222-4333-8444-555555555555";
let t: Record<string, Row[]>;
let files: Map<string, number>;
let zoom: {
  meetings: Row[];
  /** What the file really holds. */
  sends: number;
  deleted: string[];
  asked: string[];
  auth: (string | null)[];
  refuses: boolean;
  strangers: boolean;
};

const recording = (): Row => t.session_recordings[0];
const meeting = (o: Row = {}): Row => ({
  id: 900,
  uuid: "/a//b==",
  start_time: at(0),
  duration: 60,
  recording_files: [
    {
      file_type: "MP4",
      recording_type: "shared_screen_with_speaker_view",
      status: "completed",
      file_size: 8,
      download_url: "https://us02web.zoom.us/rec/download/x",
      recording_start: at(0),
      recording_end: at(60),
    },
  ],
  ...o,
});

beforeEach(() => {
  t = {
    bookings: [
      {
        id: "b1",
        student_id: "s1",
        tutor_id: "t1",
        cohort_id: null,
        status: "completed",
        scheduled_start: at(0),
        scheduled_end: at(60),
        zoom_meeting_id: "900",
      },
    ],
    sessions: [],
    session_attendance: [{ booking_id: "b1", outcome: "held" }],
    session_transcripts: [
      {
        id: "x1",
        booking_id: "b1",
        source: "zoom",
        created_at: at(90),
        session_id: null,
        cohort_id: null,
      },
    ],
    zoom_recordings_kept: [],
    session_recordings: [],
    tutor_settings: [{ tutor_user_id: "t1", zoom_user_id: "Z1", zoom_link: null }],
    tutor_own_sessions: [],
    parent_student_links: [{ parent_user_id: "p1", student_user_id: "s1" }],
    users: [
      {
        id: "s1",
        clerk_id: "c-s1",
        role: "student",
        first_name: "Wyatt",
        last_name: "Cole",
        erased_at: null,
      },
      { id: "s2", clerk_id: "c-s2", role: "student", erased_at: null },
      { id: "t1", clerk_id: "c-t1", role: "tutor", email: "elena@example.com", erased_at: null },
      { id: "t2", clerk_id: "c-t2", role: "tutor", erased_at: null },
      { id: "p1", clerk_id: "c-p1", role: "parent", erased_at: null },
      { id: "p2", clerk_id: "c-p2", role: "parent", erased_at: null },
      { id: "a1", clerk_id: "c-a1", role: "admin", erased_at: null },
    ],
  };
  h.client = memorySupabase(t).client;
  files = new Map();
  h.store = {
    head: async (k: string) => (files.has(k) ? { size: files.get(k) } : null),
    get: async () => null,
    put: async (k: string, body: ReadableStream) => {
      const size = (await new Response(body).arrayBuffer()).byteLength;
      files.set(k, size);
      return { size };
    },
    delete: async (keys: string[]) => void keys.forEach((k) => files.delete(k)),
  };
  h.me = "c-s1";
  zoom = {
    meetings: [meeting()],
    sends: 8,
    deleted: [],
    asked: [],
    auth: [],
    refuses: false,
    strangers: false,
  };
  vi.stubEnv("SESSION_RECORDINGS", "on");
  vi.stubEnv("SESSION_RECORDINGS_SECRET", "secret");
  for (const k of ["ZOOM_ACCOUNT_ID", "ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"]) vi.stubEnv(k, "k");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) => {
    const to = String(url);
    zoom.asked.push(to);
    if (to.includes("oauth/token")) return Response.json({ access_token: "T", expires_in: 3600 });
    if (init?.method === "DELETE") {
      if (zoom.refuses) return Response.json({ code: 200 }, { status: 400 });
      zoom.deleted.push(to);
      return new Response(null, { status: 204 });
    }
    if (to.includes("/recordings?"))
      return zoom.strangers
        ? Response.json({ code: 1001 }, { status: 404 })
        : Response.json({ meetings: zoom.meetings });
    zoom.auth.push(new Headers(init?.headers).get("authorization"));
    if (to.includes("rec/download"))
      return new Response(null, { status: 302, headers: { location: "https://files.example/x" } });
    return new Response(new Uint8Array(zoom.sends));
  });
});

const hour = (now = LATER) => recordingsHour(Date.now() + 10 * 60_000, now);
const views = async (now = LATER) =>
  (await recordingViews(h.client as never, [{ id: "b1", status: "completed" }], now)).get("b1")
    ?.state;

describe("a private session's recording", () => {
  it("is copied whole, then deleted from Zoom for good", async () => {
    await hour();
    expect(recording()).toMatchObject({
      state: "ready",
      parts: [{ seconds: 3600, bytes: 8 }],
      zoom_left: false,
      problem: null,
      delete_after: "2027-04-05T23:00:00.000Z",
    });
    expect([...files.values()]).toEqual([8]);
    // a uuid with a slash is encoded twice
    expect(zoom.deleted).toEqual([
      "https://api.zoom.us/v2/meetings/%252Fa%252F%252Fb%253D%253D/recordings?action=delete",
    ]);
    // our token never leaves Zoom
    expect(zoom.auth).toEqual(["Bearer T", null]);
    expect(await views()).toBe("ready");
  });

  it("stays in Zoom while our copy is not whole, and the founder is told if it fails again", async () => {
    zoom.sends = 5;
    await hour();
    expect(recording()).toMatchObject({ state: "making", tries: 1 });
    expect(zoom.deleted).toEqual([]);
    expect(await troubles(h.client as never)).toEqual([]);
    await hour();
    expect(await troubles(h.client as never)).toMatchObject([
      { who: "Wyatt Cole", studentId: "s1" },
    ]);
    await hour();
    expect(await views()).toBe("failed");
    zoom.sends = 8;
    await hour();
    expect(recording()).toMatchObject({ state: "ready", tries: 0, problem: null });
    expect(zoom.deleted).toHaveLength(1);
  });

  it("stays in Zoom until its transcript is fetched, two days at most", async () => {
    t.session_transcripts.length = 0;
    await hour();
    expect(recording()).toMatchObject({ state: "ready", zoom_left: true });
    expect(zoom.deleted).toEqual([]);
    await hour(START + 50 * HOUR);
    expect(zoom.deleted).toHaveLength(1);
  });

  it("is tried again when Zoom will not delete its own", async () => {
    zoom.refuses = true;
    await hour();
    expect(recording()).toMatchObject({ state: "ready", zoom_left: true, tries: 1 });
    zoom.refuses = false;
    await hour();
    expect(recording()).toMatchObject({ zoom_left: false, problem: null });
  });

  it("waits for Zoom, then says there is none", async () => {
    zoom.meetings = [];
    await hour();
    expect(await views()).toBe("making");
    await hour(START + 38 * HOUR);
    expect(await views()).toBe("none");
    expect(await troubles(h.client as never)).toHaveLength(1);
  });

  it("is not copied from a room other sessions use", async () => {
    t.bookings.push({
      ...t.bookings[0],
      id: "b0",
      student_id: "s2",
      scheduled_start: at(-9000),
      scheduled_end: at(-8940),
    });
    await hour();
    expect(recording()).toMatchObject({ state: "none" });
    expect(files.size).toBe(0);
    expect(zoom.deleted).toEqual([]);
  });

  it("says nothing of a session held in a Zoom that is not Karman's", async () => {
    zoom.strangers = true;
    await hour();
    expect(recording()).toMatchObject({ state: "elsewhere" });
    expect(await views()).toBeUndefined();
  });

  it("of a missed session is only deleted from Zoom", async () => {
    t.session_attendance[0].outcome = "missed";
    t.bookings[0].status = "no_show";
    await hour(START + 30 * HOUR);
    expect(files.size).toBe(0);
    expect(recording()).toMatchObject({ state: "gone" });
  });

  it("goes after 3 months, with the switch off too, and so does the transcript with it on", async () => {
    await hour();
    vi.stubEnv("SESSION_RECORDINGS", "off");
    const end = Date.parse("2027-04-05T23:30:00Z");
    await hour(end - 48 * HOUR);
    expect(files.size).toBe(1);
    await hour(end);
    expect(files.size).toBe(0);
    expect(recording()).toMatchObject({ state: "gone", parts: [] });
    expect(t.session_transcripts).toHaveLength(1);
    vi.stubEnv("SESSION_RECORDINGS", "on");
    await hour(end + 2 * HOUR);
    expect(t.session_transcripts).toHaveLength(0);
  });

  it("goes with the student's account, a half-made copy too, and nothing is copied after", async () => {
    zoom.sends = 5;
    await hour();
    expect(files.size).toBe(1);
    await removeRecordings(h.client as never, "s1");
    expect(files.size).toBe(0);
    t.session_recordings[0].state = "making";
    t.users[0].erased_at = at(120);
    zoom.sends = 8;
    await hour();
    expect(files.size).toBe(0);
    expect(zoom.deleted).toHaveLength(1);
  });
});

it("every copy of a student with more sessions than one read gives back is found, for a list of students too", async () => {
  const ours = Array.from({ length: 300 }, (_, i) => `p${i}`);
  t.bookings = Array.from({ length: 1100 }, (_, i) => ({ ...t.bookings[0], id: `b${i}` }));
  t.bookings.push(...ours.map((id) => ({ ...t.bookings[0], id: `of-${id}`, student_id: id })));
  t.session_recordings = t.bookings.map((b) => ({ id: `r-${b.id}`, booking_id: b.id, parts: [8] }));
  h.client = memorySupabase(t, { maxIds: 200 }).client;
  expect(await copiesOf(h.client as never, ["s1", ...ours])).toHaveLength(1400);
  await removeRecordings(h.client as never, "s1");
  const left = t.session_recordings.filter((r) => (r.parts as unknown[]).length);
  expect(left.map((r) => r.booking_id)).toEqual(ours.map((id) => `of-${id}`));
});

it("a class's video is never copied, and leaves Zoom once its transcript is here", async () => {
  t.bookings.length = 0;
  t.session_transcripts = [
    {
      id: "x2",
      booking_id: null,
      session_id: "k1",
      cohort_id: "co",
      source: "zoom",
      created_at: at(90),
    },
  ];
  t.zoom_recordings_kept.push({ recording_uuid: "u1==", transcript_id: "x2" });
  h.client = memorySupabase(t).client;
  await hour();
  expect(files.size).toBe(0);
  expect(zoom.deleted).toEqual([
    "https://api.zoom.us/v2/meetings/u1%3D%3D/recordings?action=delete",
  ]);
});

it("a day with more classes than one read can name, or more sessions than it gives back, is all noted", async () => {
  const n = 1100;
  t.bookings = Array.from({ length: n }, (_, i) => ({ ...t.bookings[0], id: `b${i}` }));
  t.session_transcripts = Array.from({ length: 300 }, (_, i) => ({
    id: `x${i}`,
    booking_id: null,
    session_id: `k${i}`,
    cohort_id: "co",
    source: "zoom",
    created_at: at(90),
  }));
  t.zoom_recordings_kept = t.session_transcripts.map((x) => ({
    recording_uuid: `u-${x.id}`,
    transcript_id: x.id,
  }));
  h.client = memorySupabase(t, { maxIds: 200 }).client;
  // no time left to copy anything: only what there is to do is written down
  await recordingsHour(0, LATER);
  expect(t.session_recordings.filter((r) => r.booking_id)).toHaveLength(n);
  expect(t.session_recordings.filter((r) => r.session_id)).toHaveLength(300);
});

it("with the switch off, nothing is asked of Zoom or written", async () => {
  vi.stubEnv("SESSION_RECORDINGS", "off");
  await hour();
  expect(zoom.asked).toEqual([]);
  expect(t.session_recordings).toEqual([]);
  expect(await views()).toBeUndefined();
});

describe("opening one", () => {
  beforeEach(() => {
    t.session_recordings.push({
      id: ID,
      booking_id: "b1",
      state: "ready",
      parts: [{ seconds: 3600, bytes: 8 }],
      tries: 0,
      delete_after: "2099-01-01T00:00:00Z",
    });
  });
  const as = async (me: string) => {
    h.me = me;
    return !!(await openRecordingAction(ID));
  };
  it("is for the student, their parent, that session's tutor and the founder", async () => {
    for (const me of ["c-s1", "c-p1", "c-t1", "c-a1"])
      expect([me, await as(me)]).toEqual([me, true]);
    for (const me of ["c-s2", "c-p2", "c-t2", "c-nobody", ""])
      expect([me, await as(me)]).toEqual([me, false]);
  });
  it("is refused once it is over, not held, a class's, or the switch is off", async () => {
    const r = t.session_recordings[0];
    r.delete_after = "2027-01-06T00:00:00Z";
    vi.useFakeTimers({ now: Date.parse("2027-01-07T00:00:00Z") });
    expect(await as("c-s1")).toBe(false);
    vi.useRealTimers();
    r.delete_after = "2099-01-01T00:00:00Z";
    Object.assign(t.bookings[0], { status: "scheduled" });
    t.session_attendance[0].outcome = "unclear";
    expect(await as("c-s1")).toBe(false);
    Object.assign(t.bookings[0], { status: "completed", cohort_id: "co" });
    t.session_attendance[0].outcome = "held";
    expect(await as("c-s1")).toBe(false);
    t.bookings[0].cohort_id = null;
    expect(await as("c-s1")).toBe(true);
    vi.stubEnv("SESSION_RECORDINGS", "off");
    expect(await as("c-s1")).toBe(false);
  });
});
