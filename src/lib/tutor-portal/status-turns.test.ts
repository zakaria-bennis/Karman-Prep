// What a tutor's drafts may ask of the AI: none before the session has begun, and a day's worth after it; then the plain
// draft, with a word that says so, and the AI's again the next day. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  write: vi.fn(),
  choose: vi.fn(async () => null),
  take: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: false, FROM: "", resend: null }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: h.take }));
vi.mock("./access", () => ({ tutorById: vi.fn(), mayTeach: async () => true }));
vi.mock("./links", () => ({
  linkReady: () => false,
  zoomOpenTo: () => true,
  sendFromLinkedMail: vi.fn(),
}));
vi.mock("./zoom", () => ({ pullZoomTranscript: async () => false }));
vi.mock("./status-ai", () => ({ writeStatus: h.write }));
vi.mock("./ai", () => ({ askModel: h.choose, DRAFT_MS: 60_000 }));
vi.mock("@/lib/student-memory/store", () => ({ taughtIn: async () => [] }));
vi.mock("./student", () => ({
  loadStudentView: async () => ({
    first: "Ana",
    plan: [
      { skill: "Percentages", why: "", covered: true },
      { skill: "Verb forms", why: "", covered: true },
    ],
    homework: [],
    exam: null,
    findings: null,
    last: null,
    testDate: null,
    next: null,
    student: { sittings: [], days: 0 },
  }),
}));

import type { TutorCaller } from "./access";
import { buildStatusDraft } from "./status-server";

const NOW = Date.parse("2026-12-28T18:00:00Z");
const caller = {
  ...{ userId: "u-t", clerkId: "c-t", name: "Daniel Reed" },
  zone: "America/Chicago",
} as TutorCaller;
const build = (opts = {}, startsIn = -2) => {
  const start = NOW + startsIn * 3_600_000;
  return buildStatusDraft(
    caller,
    "b1",
    {
      studentId: "u-ana",
      start: new Date(start).toISOString(),
      end: new Date(start + 3_600_000).toISOString(),
      minutes: 60,
    },
    0,
    opts
  );
};
const saved = () => h.db.tables.bookings[0].status_pending as { text: string } | null;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ANTHROPIC_API_KEY", "synthetic-not-a-key");
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  h.write.mockResolvedValue({ text: "Written." });
  h.take.mockResolvedValue({ ok: true, left: 1, giveBack: async () => {} });
  h.db = memorySupabase({
    users: [{ id: "u-ana", clerk_id: "c-ana", first_name: "Ana", time_zone: null }],
    bookings: [
      { id: "b1", recap_email_sent: false, status_pending: null, status_pending_at: null },
    ],
    session_transcripts: [
      {
        ...{ id: "t1", booking_id: "b1", source: "zoom", created_at: "2026-12-28T17:30:00Z" },
        body: "Daniel: Today is percentages and verb forms.",
      },
    ],
    parent_student_links: [],
    tutor_settings: [],
  });
});

it("counts each draft the AI writes, and none that only opens what is kept", async () => {
  expect((await build())!.text).toBe("Written.");
  await build();
  expect(h.take).toHaveBeenCalledOnce();
  expect(h.take).toHaveBeenCalledWith("status-draft:c-t", 40);
  await build({ fresh: true });
  expect(h.take).toHaveBeenCalledTimes(2);
});

it("is the plain draft past the day's last, says so, and is written the next day", async () => {
  h.take.mockResolvedValue({ ok: false, why: "limit" });
  const d = (await build())!;
  expect(d.text).toContain("Session Duration");
  expect(d).toMatchObject({ polished: false, why: "limit" });
  expect(h.write).not.toHaveBeenCalled();
  expect(h.choose).not.toHaveBeenCalled();
  expect(saved()).toBeNull();
  h.take.mockResolvedValue({ ok: true, left: 39, giveBack: async () => {} });
  expect(await build()).toMatchObject({ text: "Written.", why: null });
});

it("leaves the words that are kept when they can't be written again today", async () => {
  await build();
  h.take.mockResolvedValue({ ok: false, why: "limit" });
  expect(await build({ fresh: true })).toMatchObject({ text: "Written.", why: "limit" });
  expect(saved()?.text).toBe("Written.");
});

it("asks nothing of the AI before the session has begun, and keeps no draft in its place", async () => {
  expect((await build({}, 2))!.text).toContain("Session Duration");
  expect(h.take).not.toHaveBeenCalled();
  expect(h.write).not.toHaveBeenCalled();
  expect(saved()).toBeNull();
});

it("doesn't count the one written for them once the transcript comes", async () => {
  expect((await build({ again: true }))!.text).toBe("Written.");
  expect(h.take).not.toHaveBeenCalled();
});

it("claims the booked hour only when the tutor did not end it clearly early", async () => {
  h.take.mockResolvedValue({ ok: false, why: "limit" });
  const ends = (min: number) =>
    (h.db.tables.session_ends = [
      { booking_id: "b1", ended_at: new Date(NOW - 120 * 60_000 + min * 60_000).toISOString() },
    ]);
  expect((await build())!.text).toContain("(1 hour)");
  ends(57);
  expect((await build())!.text).toContain("(1 hour)");
  ends(5);
  expect((await build())!.text).not.toContain("hour)");
});
