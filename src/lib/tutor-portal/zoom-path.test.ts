// The whole way from a tutor connecting Zoom to a status waiting for them, through our own code, with a
// stand-in for Zoom (src/test/zoom-stand-in.ts) and for the AI. Invented people and words only.
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { memorySupabase } from "@/test/memory-supabase";
import { keepsTranscripts, zoomEvent, zoomStandIn } from "@/test/zoom-stand-in";

const m = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  later: [] as Promise<unknown>[],
  ai: vi.fn(),
  mail: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: (work: () => Promise<unknown>) => m.later.push(work()),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "",
  resend: { emails: { send: m.mail } },
}));
vi.mock("@/lib/ai/ledger", () => ({ withinCap: async () => true, noteClaude: async () => {} }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: m.ai };
  },
}));
vi.mock("@/lib/student-memory/read-session", () => ({ readWaiting: async () => 0 }));
vi.mock("@/lib/student-memory/store", () => ({ taughtIn: async () => [] }));
vi.mock("./access", () => ({
  mayTeach: async () => true,
  tutorById: async (id: string) => ({
    ...{ userId: id, clerkId: `c_${id}`, name: "Dana Reyes", first: "Dana", email: null },
    ...{ role: "tutor", kind: "staff", readOnly: false, zone: "America/Chicago" },
  }),
}));
vi.mock("./student", () => ({
  loadStudentView: async (_: unknown, clerkId: string) => ({
    first: clerkId === "c_ana" ? "Ana" : "Ben",
    clerkId,
    plan: [],
    homework: [],
    student: { sittings: [], days: 0 },
    exam: null,
    next: null,
    last: null,
    findings: null,
    testDate: null,
  }),
}));

import { POST } from "@/app/api/webhooks/tutor-zoom/route";
import { accessFor, finishLink } from "./links";
import { buildStatusDraft, keepEdits } from "./status-server";
import { zoomMeeting } from "./zoom";
import { catchUpTranscripts } from "./zoom-catch-up";

const SECRET = "hook-secret";
const T = "tutor-1";
const at = (clock: string) => `2026-12-15T${clock}:00.000Z`;
const summary = (first: string) =>
  `${first} and the tutor started from the homework and looked at which questions had taken the longest, because that is where most of the time in the second module was going, and so we made one skill the focus of this session.\n\nIn Math, we covered Circle Equations, reading the center and the radius straight from the equation, and completing the square when the equation is given in expanded form. ${first} worked through several of these with less and less help and could say what each step was for by the end. The remaining work is to do the same steps without a reminder.`;

let zoom: ReturnType<typeof zoomStandIn>;
const booking = (id: string, student: string, from: string, to: string, over: object = {}) => ({
  ...{ id, tutor_id: T, student_id: student, cohort_id: null, status: "completed" },
  ...{ scheduled_start: at(from), scheduled_end: at(to), duration_minutes: 60 },
  ...{ recap_email_sent: false, status_pending: null, status_pending_at: null },
  ...{ zoom_meeting_id: null, ...over },
});
type Pending = { text: string; by: string; polished: boolean; fromTranscript: boolean };
const row = (id: string) => m.db.tables.bookings.find((b) => b.id === id)!;
const draftOf = (id: string) => row(id).status_pending as Pending | null;
const kept = () => m.db.tables.session_transcripts;
const record = (uuid: string, start: string, words: string[] | null, id = 555, minutes = 55) =>
  zoom.recordings.push({
    ...{ id, uuid, minutes, said: words },
    start_time: (start.includes("T") ? `${start}:00Z` : at(start)).replace(".000", ""),
  });
const said = (who: string, about: string) => [
  "Dana Reyes: Let's look at the equation of the circle.",
  `${who}: ${about}`,
];
const settle = async () => {
  await Promise.all(m.later.splice(0));
};
const announce = async (start: string) => {
  const res = await POST(
    zoomEvent(SECRET, "recording.transcript_completed", {
      account_id: "acc",
      object: { id: 555, uuid: "any", host_id: "zoom-user", start_time: at(start) },
    })
  );
  await settle();
  return res.status;
};
const now = (clock: string) => vi.setSystemTime(new Date(at(clock)));
const hourly = () => catchUpTranscripts();
const open = (id: string, opts = {}) => {
  const b = row(id) as Record<string, string>;
  const caller = { userId: T, name: "Dana Reyes", zone: "America/Chicago" } as never;
  const held = { studentId: b.student_id, start: b.scheduled_start, end: b.scheduled_end };
  return buildStatusDraft(caller, id, { ...held, minutes: 60 }, 0, opts);
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  now("15:00");
  vi.stubEnv("ZOOM_OAUTH_CLIENT_ID", "client");
  vi.stubEnv("ZOOM_OAUTH_CLIENT_SECRET", "shh");
  vi.stubEnv("ZOOM_OAUTH_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("TUTOR_SECRETS_KEY", randomBytes(32).toString("base64"));
  vi.stubEnv("ANTHROPIC_API_KEY", "synthetic-not-a-key");
  const { memorySupabase } = await import("@/test/memory-supabase");
  m.db = memorySupabase(
    {
      users: [
        { id: "ana", clerk_id: "c_ana", first_name: "Ana", time_zone: "America/Chicago" },
        { id: "ben", clerk_id: "c_ben", first_name: "Ben", time_zone: "America/Chicago" },
      ],
      bookings: [booking("b4", "ana", "16:00", "17:00")],
    },
    { rpc: keepsTranscripts(() => m.db.tables) }
  );
  zoom = zoomStandIn({ id: "zoom-user" });
  vi.stubGlobal("fetch", vi.fn(zoom.answer));
  m.mail.mockReset();
  m.ai.mockReset().mockImplementation(async (ask: { messages: { content: string }[] }) => ({
    model: "m",
    stop_reason: "end_turn",
    usage: { input_tokens: 1, output_tokens: 1 },
    content: [
      { type: "text", text: summary(/Student: (\w+)/.exec(ask.messages[0].content)?.[1] ?? "") },
    ],
  }));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await finishLink("zoom", T, "good-code", "https://karman.test")).toBe(true);
});
afterEach(() => {
  // whatever happened, nothing reached a parent by itself
  expect(m.mail).not.toHaveBeenCalled();
  for (const t of ["parent_session_notes", "tutor_parent_messages", "status_email_log"])
    expect(m.db.tables[t] ?? []).toHaveLength(0);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the connection", () => {
  it("keeps who the tutor is in Zoom, and their tokens only sealed", () => {
    const [s] = m.db.tables.tutor_settings;
    expect(s).toMatchObject({ tutor_user_id: T, zoom_user_id: "zoom-user" });
    expect(JSON.stringify(s)).not.toMatch(/access-1|refresh-1/);
  });

  it("refreshes an access token an hour old, each time from the newest refresh token", async () => {
    now("16:30");
    expect(await accessFor("zoom", T)).toBe("access-2");
    now("17:45");
    expect(await accessFor("zoom", T)).toBe("access-3");
    expect(await accessFor("zoom", T)).toBe("access-3");
    expect(zoom.calls.filter((c) => c === "POST /oauth/token")).toHaveLength(3);
  });

  it("asks for a new token once when two need one at the same moment", async () => {
    now("16:30");
    expect(await Promise.all([1, 2, 3].map(() => accessFor("zoom", T)))).toEqual(
      Array(3).fill("access-2")
    );
    expect(zoom.calls.filter((c) => c === "POST /oauth/token")).toHaveLength(2);
    expect(m.db.tables.tutor_settings[0].zoom_connected_at).toBeTruthy();
  });

  it("shows as not connected once Zoom refuses the refresh", async () => {
    zoom.state.refused = true;
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 0 });
    expect(m.db.tables.tutor_settings[0]).toMatchObject({ zoom_connected_at: null });
  });

  it("forgets the tutor's Zoom when they remove the app there", async () => {
    const res = await POST(zoomEvent(SECRET, "app_deauthorized", { user_id: "zoom-user" }));
    await settle();
    expect(res.status).toBe(200);
    expect(m.db.tables.tutor_settings[0]).toMatchObject({
      ...{ zoom_oauth_enc: null, zoom_connected_at: null, zoom_user_id: null },
    });
  });

  it("makes a meeting that records itself in the cloud", async () => {
    const made = await zoomMeeting(T, { topic: "SAT", start: at("16:00"), minutes: 60 });
    expect(made?.join).toBe(`https://us02web.zoom.us/j/${made?.id}`);
    expect(zoom.meetings[0]).toMatchObject({
      ...{ type: 2, start_time: at("16:00"), duration: 60 },
      settings: { auto_recording: "cloud" },
    });
  });
});

describe("a session's transcript", () => {
  it("is kept when Zoom says it is ready, and the status waits for the tutor within the hour", async () => {
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    now("17:20");
    expect(await announce("16:01")).toBe(200);
    expect(kept()).toMatchObject([{ booking_id: "b4", student_user_id: "ana", source: "zoom" }]);
    expect(kept()[0].body).toContain("Ana Ruiz: The radius is six.");
    // writing takes longer than Cloudflare gives the message
    expect(m.ai).not.toHaveBeenCalled();
    now("18:00");
    expect(await hourly()).toMatchObject({ written: 1 });
    expect(draftOf("b4")).toMatchObject({ by: "auto", polished: true, fromTranscript: true });
    expect(draftOf("b4")!.text).toContain("Circle Equations");
    expect(row("b4").recap_email_sent).toBe(false);
  });

  it("is found by the hourly look when Zoom says nothing, and written once", async () => {
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 1, written: 1 });
    now("19:00");
    expect(await hourly()).toMatchObject({ sessions: 0, written: 0 });
    expect(kept()).toHaveLength(1);
    expect(m.ai).toHaveBeenCalledTimes(1);
  });

  it("is kept once when Zoom says it twice, even at the same moment", async () => {
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    now("17:20");
    await Promise.all([announce("16:01"), announce("16:01")]);
    await announce("16:01");
    expect(kept()).toHaveLength(1);
  });

  it("goes to the right one of two sessions back to back on one personal link", async () => {
    m.db.tables.bookings.push(booking("b5", "ben", "17:00", "18:00"));
    record("r4", "15:58", said("Ana Ruiz", "The radius is six."));
    record("r5", "16:57", said("Ben Okafor", "I moved the seven over."));
    now("19:00");
    expect(await hourly()).toMatchObject({ sessions: 2, written: 2 });
    const of = (id: string) => kept().find((k) => k.booking_id === id)!.body;
    expect(of("b4")).toMatch(/Ana Ruiz/);
    expect(of("b4")).not.toMatch(/Ben/);
    expect(of("b5")).toMatch(/Ben Okafor/);
    expect(of("b5")).not.toMatch(/Ana/);
    expect(draftOf("b5")!.text).toContain("Ben");
  });

  it("comes from the session's own meeting, whatever else was recorded then", async () => {
    row("b4").zoom_meeting_id = "777";
    record("mine", "16:20", said("Ana Ruiz", "The radius is six."), 777);
    record("other", "16:00", said("Someone Else", "Not this one."), 555);
    now("18:00");
    await hourly();
    expect(kept()).toMatchObject([{ zoom_meeting_uuid: "mine" }]);
  });

  it("holds both parts of a meeting that dropped, and waits for the second", async () => {
    record("one", "16:00", said("Ana Ruiz", "First half."), 555, 28);
    record("two", "16:30", null);
    now("17:10");
    await announce("16:00");
    expect(kept() ?? []).toHaveLength(0);
    zoom.recordings[1].said = said("Ana Ruiz", "Second half.");
    now("18:00");
    await hourly();
    expect(kept()[0].body).toMatch(/First half[\s\S]*Second half/);
  });

  it("takes the part there is when the other never gets a transcript", async () => {
    record("one", "16:00", said("Ana Ruiz", "First half."), 555, 28);
    record("two", "16:30", null);
    now("23:30");
    expect(await hourly()).toMatchObject({ sessions: 1 });
  });

  it("is picked up hours late, and replaces only the draft made without it", async () => {
    record("r4", "16:01", null);
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 0, written: 0 });
    // the tutor looked: a draft from the record alone is kept
    expect(await open("b4")).toMatchObject({ fromTranscript: false, notes: null, zoom: true });
    zoom.recordings[0].said = said("Ana Ruiz", "The radius is six.");
    now("22:00");
    expect(await hourly()).toMatchObject({ sessions: 1, written: 1 });
    expect(draftOf("b4")).toMatchObject({ fromTranscript: true });
  });

  it("never takes the place of what the tutor wrote", async () => {
    now("18:00");
    await open("b4");
    await keepEdits("b4", { subject: "Ana Status", text: "My own words." });
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    now("19:00");
    expect(await hourly()).toMatchObject({ sessions: 1, written: 0 });
    expect(draftOf("b4")).toMatchObject({ by: "tutor", text: "My own words." });
    expect(await open("b4")).toMatchObject({ text: "My own words.", edited: true });
  });

  it("leaves the tutor's own words when they ask for new ones and the AI has none", async () => {
    now("18:00");
    await open("b4");
    await keepEdits("b4", { subject: "Ana Status", text: "My own words." });
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    m.ai.mockRejectedValue(new Error("overloaded"));
    expect(await open("b4", { fresh: true })).toMatchObject({
      text: "My own words.",
      edited: true,
    });
    expect(draftOf("b4")).toMatchObject({ by: "tutor", text: "My own words." });
    expect(kept()).toHaveLength(1);
  });

  it("of a class belongs to the class, and nobody's status is written from it", async () => {
    m.db.tables.bookings = [];
    m.db.tables.sessions = [
      { ...booking("c1", "", "16:00", "17:00"), student_id: undefined, cohort_id: "class" },
    ];
    record("r", "16:00", said("Ana Ruiz", "The radius is six."));
    now("18:00");
    expect(await hourly()).toMatchObject({ classes: 1, written: 0 });
    expect(kept()).toMatchObject([{ cohort_id: "class", session_id: "c1" }]);
    expect(m.ai).not.toHaveBeenCalled();
  });
});

describe("another student's words", () => {
  const body = () => String(kept()?.[0]?.body ?? "");
  const own = () => (row("b4").zoom_meeting_id = "777");

  it("stay out when the same room is used again after the session", async () => {
    record("one", "16:00", said("Ana Ruiz", "The radius is six."), 555, 30);
    record("two", "16:40", said("Someone Else", "Not hers."));
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 1 });
    expect(body()).toMatch(/Ana Ruiz/);
    expect(body()).not.toMatch(/Someone Else/);
  });

  it("stay out when the next session is nearer, however short the gap", async () => {
    m.db.tables.bookings.push(booking("b5", "ben", "17:00", "18:00"));
    record("one", "16:00", said("Ana Ruiz", "The radius is six."), 555, 36);
    record("two", "16:38", said("Ben Okafor", "I came early."));
    now("19:00");
    await hourly();
    expect(kept()).toHaveLength(1);
    expect(body()).not.toMatch(/Ben/);
  });

  it("stay out when two sessions were at the same time", async () => {
    m.db.tables.bookings.push(booking("b5", "ben", "16:00", "17:00"));
    record("r", "16:01", said("Ben Okafor", "I moved the seven over."));
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 0 });
  });

  it("stay out when the session's own room was used only on other days", async () => {
    own();
    record("before", "2026-12-14T20:00", said("Someone Else", "Monday."), 777);
    record("after", "19:00", said("Another One", "Later."), 777);
    now("21:00");
    expect(await hourly()).toMatchObject({ sessions: 0 });
  });

  it("stay out when the room is not this session's alone", async () => {
    own();
    m.db.tables.bookings.push(
      booking("old", "ben", "10:00", "11:00", { zoom_meeting_id: "777", status: "cancelled" })
    );
    record("later", "18:00", said("Ben Okafor", "Not hers."), 777);
    now("20:00");
    expect(await hourly()).toMatchObject({ sessions: 0 });
  });

  it("stay out when the session's own room is empty and another was in use", async () => {
    own();
    record("other", "16:05", said("Someone Else", "Not hers."), 555);
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 0 });
  });

  it("do not keep away a session held late in a room of its own", async () => {
    own();
    record("late", "18:00", said("Ana Ruiz", "The radius is six."), 777);
    now("20:00");
    expect(await hourly()).toMatchObject({ sessions: 1 });
    expect(body()).toMatch(/Ana Ruiz/);
  });

  it("do not come through a second part that already served a session", async () => {
    record("one", "16:00", said("Ana Ruiz", "First half."), 555, 28);
    record("two", "16:30", said("Ana Ruiz", "Second half."), 555, 25);
    now("18:00");
    expect(await hourly()).toMatchObject({ sessions: 1 });
    expect(body()).toMatch(/Second half/);
    m.db.tables.bookings.push(booking("b5", "ben", "16:30", "17:30"));
    now("19:00");
    expect(await hourly()).toMatchObject({ sessions: 0 });
    expect(kept()).toHaveLength(1);
  });
});

describe("an outside tutor's own session", () => {
  const mine = () => m.db.tables.tutor_own_sessions[0];
  beforeEach(() => {
    m.db.tables.bookings = [];
    m.db.tables.tutor_own_sessions = [
      {
        ...{ id: "o1", tutor_user_id: T, student_user_id: "ana", starts_at: at("16:00") },
        ...{ minutes: 60, canceled_at: null, transcript: null, zoom_meeting_uuid: null },
        ...{ status_written_at: null, status_text: null, status_sent_at: null },
      },
    ];
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
  });

  it("has its transcript kept when Zoom says so, and its status written within the hour, once", async () => {
    now("17:20");
    await announce("16:01");
    expect(mine().transcript).toContain("Ana Ruiz: The radius is six.");
    expect(kept() ?? []).toHaveLength(0);
    expect(m.ai).not.toHaveBeenCalled();
    now("18:00");
    expect(await hourly()).toMatchObject({ written: 1 });
    expect(mine().status_text).toContain("Circle Equations");
    now("19:00");
    expect(await hourly()).toMatchObject({ written: 0 });
    expect(m.ai).toHaveBeenCalledTimes(1);
    expect(mine().status_sent_at).toBeNull();
  });

  describe("beside one of a student who left the code", () => {
    const left = (when: string | null, starts = "16:00") => {
      m.db.tables.tutor_own_sessions.push({
        ...{ ...mine(), id: "o2", student_user_id: "ben", starts_at: at(starts) },
        // written already, so only its place beside the other counts
        ...{ status_sent_at: at("15:00"), status_text: "x" },
      });
      m.db.tables.tutor_affiliates = [{ id: "aff", tutor_user_id: T }];
      m.db.tables.tutor_affiliate_redemptions = [
        { affiliate_id: "aff", student_user_id: "ben", removed_at: when },
      ];
      now("18:00");
      return hourly();
    };

    it("still has its transcript", async () => {
      expect(await left("2026-12-10T12:00:00Z")).toMatchObject({ written: 1 });
      expect(mine().transcript).toContain("Ana Ruiz");
    });

    it("has none while that student is on the code", async () => {
      expect(await left(null)).toMatchObject({ written: 0 });
    });

    it("has none when they left only after their session was held", async () => {
      zoom.recordings[0].start_time = "2026-12-15T16:40:00Z";
      expect(await left(at("17:40"), "17:00")).toMatchObject({ written: 0 });
      expect(mine().transcript).toBeNull();
    });
  });

  it("is found with no word from Zoom, and tried again after the AI failed", async () => {
    const good = m.ai.getMockImplementation()!;
    m.ai.mockRejectedValue(new Error("overloaded"));
    now("18:00");
    expect(await hourly()).toMatchObject({ written: 0 });
    m.ai.mockImplementation(good);
    now("19:00");
    expect(await hourly()).toMatchObject({ written: 1 });
  });

  it("is still written when a part of it never got a transcript", async () => {
    zoom.recordings[0].minutes = 28;
    record("two", "16:31", null);
    now("18:00");
    expect(await hourly()).toMatchObject({ written: 0 });
    now("23:30");
    expect(await hourly()).toMatchObject({ written: 1 });
  });

  it("is written when its transcript came late, and the AI is not asked for ever", async () => {
    zoom.recordings[0].said = null;
    now("18:00");
    expect(await hourly()).toMatchObject({ written: 0 });
    zoom.recordings[0].said = said("Ana Ruiz", "The radius is six.");
    const good = m.ai.getMockImplementation()!;
    m.ai.mockRejectedValue(new Error("overloaded"));
    vi.setSystemTime(new Date("2026-12-16T09:00:00Z"));
    expect(await hourly()).toMatchObject({ written: 0 });
    m.ai.mockImplementation(good);
    vi.setSystemTime(new Date("2026-12-16T16:00:00Z"));
    expect(await hourly()).toMatchObject({ written: 0 });
    vi.setSystemTime(new Date("2026-12-16T14:00:00Z"));
    expect(await hourly()).toMatchObject({ written: 1 });
  });
});

describe("an AI that cannot write it", () => {
  it("leaves a plain draft that says so, and is asked again for a few hours", async () => {
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    const good = m.ai.getMockImplementation()!;
    m.ai.mockRejectedValue(new Error("overloaded"));
    now("18:00");
    await hourly();
    expect(draftOf("b4")).toMatchObject({ polished: false, fromTranscript: true });
    m.ai.mockImplementation(good);
    now("19:00");
    expect(await hourly()).toMatchObject({ written: 1 });
    expect(draftOf("b4")).toMatchObject({ polished: true });
  });

  it("keeps the AI's earlier words when writing again fails", async () => {
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    now("18:00");
    await hourly();
    const good = draftOf("b4")!.text;
    m.ai.mockRejectedValue(new Error("overloaded"));
    expect(await open("b4", { fresh: true })).toMatchObject({ text: good, polished: true });
    expect(draftOf("b4")).toMatchObject({ text: good, polished: true });
  });

  it("is not asked for ever", async () => {
    record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
    m.ai.mockRejectedValue(new Error("overloaded"));
    for (const h of ["18:00", "19:00", "23:30"]) {
      now(h);
      await hourly();
    }
    expect(m.ai).toHaveBeenCalledTimes(2);
  });
});

it("a status that went out shows the words that went, and is never written again", async () => {
  Object.assign(row("b4"), {
    recap_email_sent: true,
    status_draft: { student_performance_progress: "What the parents read." },
    status_pending: { text: "An older draft.", by: "auto", fromTranscript: false, picks: [] },
  });
  record("r4", "16:01", said("Ana Ruiz", "The radius is six."));
  now("18:00");
  expect(await hourly()).toMatchObject({ sessions: 1, written: 0 });
  expect(await open("b4")).toMatchObject({ text: "What the parents read.", alreadySent: true });
  expect(m.ai).not.toHaveBeenCalled();
});
