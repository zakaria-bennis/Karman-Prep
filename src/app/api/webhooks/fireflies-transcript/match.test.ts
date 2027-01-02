// A recording goes to its own session, or to none: one Zoom room may serve every student of a tutor.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

type Row = Record<string, unknown>;
const t = vi.hoisted(() => ({
  rows: {} as Record<string, Row[]>,
  fetch: vi.fn(),
  failing: false,
}));
vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_: string, handler: unknown) => handler,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const { client } = memorySupabase(t.rows, {
      unique: { webhook_events: ["source", "external_event_id"] },
    } as never);
    if (!t.failing) return client;
    const from = client.from.bind(client);
    const down = {
      then: (r: (v: unknown) => void) => r({ data: null, error: { message: "down" } }),
    };
    const any: unknown = new Proxy(down, {
      get: (o, k) => (k === "then" ? o.then : () => any),
    });
    return Object.assign(client, {
      from: (table: string) => (table === "bookings" ? any : from(table as never)),
    });
  },
}));
vi.mock("@/lib/integrations/fireflies/client", async (real) => ({
  ...(await real<object>()),
  fetchFirefliesTranscript: t.fetch,
}));
vi.mock("@/lib/integrations/openai/generate-status-draft", () => ({
  generateStatusDraft: async () => ({ summary: "ok" }),
}));

import { POST } from "./route";

const ROOM = "81234567890";
const NOW = Date.UTC(2027, 0, 5, 20, 0);
const session = (id: string, minutes: number, more: Row = {}) => ({
  id,
  tutor_id: "jo",
  student_id: `student of ${id}`,
  plan_tier: "private",
  cohort_id: null,
  status: "scheduled",
  scheduled_start: new Date(NOW + minutes * 60_000).toISOString(),
  duration_minutes: 60,
  zoom_meeting_id: ROOM,
  zoom_join_url: `https://zoom.us/j/${ROOM}`,
  ...more,
});
/** The sessions that hold the transcript after a recording of 8 PM came in. */
const send = async (bookings: Row[], said: Row = {}, tutor_settings: Row[] = []) => {
  const users = bookings.map((b) => ({ id: b.student_id, email: `${b.id}@example.invalid` }));
  t.rows = { webhook_events: [], bookings, users, notifications: [], tutor_settings };
  t.fetch.mockResolvedValue({
    sentences: [{ speaker_name: "Jo", text: "hello", start_time: 0 }],
    duration: 60,
    date: NOW,
    meeting_link: `https://zoom.us/j/${ROOM}?pwd=x`,
    meeting_attendees: [],
    ...said,
  });
  const res = await POST(
    new Request("https://x.test/api/webhooks/fireflies-transcript?token=k", {
      method: "POST",
      body: JSON.stringify({ meetingId: "m-1" }),
    })
  );
  return {
    status: res.status,
    got: t.rows.bookings!.filter((b) => b.transcript).map((b) => b.id),
  };
};
beforeEach(() => {
  t.failing = false;
  vi.stubEnv("FIREFLIES_WEBHOOK_TOKEN", "k");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
const noRoom = { zoom_meeting_id: null, zoom_join_url: null };

it("takes the session held at that time, not the room's latest or next one", async () => {
  const all = [session("last week", -7 * 1440), session("now", 2), session("next", 7 * 1440)];
  expect((await send(all)).got).toEqual(["now"]);
});

it("never takes a canceled or missed one", async () => {
  for (const status of ["cancelled", "no_show"]) {
    expect((await send([session("off", 0, { status }), session("held", 20)])).got).toEqual([
      "held",
    ]);
    expect((await send([session("off", 0, { status })])).got).toEqual([]);
  }
});

it("takes none when two could be it, or when the room was used at another time", async () => {
  expect((await send([session("a", -15), session("b", 15)])).got).toEqual([]);
  expect((await send([session("later", 60)])).got).toEqual([]);
  expect((await send([session("now", 0)], { date: null })).got).toEqual([]);
});

it("finds the room in the link alone, and never by a part of its number", async () => {
  const link = (room: string) => ({
    zoom_meeting_id: null,
    zoom_join_url: `https://zoom.us/j/${room}`,
  });
  expect((await send([session("now", 0, link(ROOM))])).got).toEqual(["now"]);
  expect((await send([session("other", 0, link(`${ROOM}1`))])).got).toEqual([]);
});

it("without a room, needs the student among those who attended", async () => {
  const one = [session("mine", 0, noRoom)];
  expect((await send(one)).got).toEqual([]);
  const meeting_attendees = [{ displayName: null, email: "Mine@example.invalid" }];
  expect((await send(one, { meeting_attendees })).got).toEqual(["mine"]);
});

it("with no room noted, takes the session of the tutor whose own link is the room", async () => {
  const link = (tutor: string, room: string) => [
    { tutor_user_id: tutor, zoom_link: `https://us02web.zoom.us/j/${room}?pwd=x` },
  ];
  const all = () => [
    session("hers", 0, noRoom),
    session("another tutor's", 0, { ...noRoom, tutor_id: "al" }),
  ];
  expect((await send(all(), {}, link("jo", ROOM))).got).toEqual(["hers"]);
  expect((await send(all(), {}, link("jo", `${ROOM}1`))).got).toEqual([]);
  // two of hers that could both be it, and one that has another room: none
  const two = [session("a", -15, noRoom), session("b", 15, noRoom)];
  expect((await send(two, {}, link("jo", ROOM))).got).toEqual([]);
  const elsewhere = { zoom_meeting_id: "82222222222", zoom_join_url: null };
  expect((await send([session("else", 0, elsewhere)], {}, link("jo", ROOM))).got).toEqual([]);
});

it("gives a class's recording to the class once", async () => {
  const inClass = { plan_tier: "small_group", cohort_id: "c" };
  expect((await send([session("a", 0, inClass), session("b", 0, inClass)])).got).toEqual(["a"]);
});

it("tries again when the sessions could not be read", async () => {
  t.failing = true;
  expect((await send([session("now", 0)])).status).toBe(500);
});

it("takes none when the session before, in the same room, was still going on", async () => {
  const both = (ends: number) => [session("before", ends - 60), session("next", 15)];
  // stopped and started again with 15 minutes to go
  expect((await send(both(15))).got).toEqual([]);
  // the tutor opened the next one a few minutes early: it is the next one's
  const early = () => [session("before", -55), session("next", 5)];
  expect((await send(early())).got).toEqual(["next"]);
  // started again for the last five minutes only
  expect((await send(early(), { duration: 6 })).got).toEqual([]);
  // the one before was over
  expect((await send([session("before", -60), session("next", 5)])).got).toEqual(["next"]);
});

it("leaves the words of a status that was sent, and says nothing of a new draft", async () => {
  const words = { summary: "the tutor's own" };
  await send([session("now", 0, { recap_email_sent: true, status_draft: words })]);
  expect(t.rows.bookings![0]).toMatchObject({
    status_draft: words,
    transcript_source: "fireflies",
  });
  expect(t.rows.notifications).toEqual([]);
  await send([session("now", 0, { recap_email_sent: false, status_draft: null })]);
  expect(t.rows.bookings![0]!.status_draft).toEqual({ summary: "ok" });
  expect(t.rows.notifications).toHaveLength(1);
});
