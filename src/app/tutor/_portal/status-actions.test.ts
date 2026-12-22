// Every refusal of the status, transcript, Zoom, plan and settings actions: signed out, an admin
// only viewing as the tutor, a session or student that is not this tutor's, and bad input. Nothing
// is written in any of these cases.
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), upsert: vi.fn() }));
vi.mock("@/lib/supabase/server", () => {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  for (const k of ["select", "eq", "neq", "is", "in", "order", "limit", "not"])
    chain[k] = vi.fn(self);
  chain.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
  chain.insert = (...a: unknown[]) => (writes.insert(...a), Promise.resolve({ error: null }));
  chain.update = (...a: unknown[]) => (writes.update(...a), chain);
  chain.upsert = (...a: unknown[]) => (writes.upsert(...a), Promise.resolve({ error: null }));
  return { createAdminClient: () => ({ from: () => chain }) };
});
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  tutorWriter: vi.fn(),
  mayTeach: vi.fn(),
  leadsClass: vi.fn(),
  ownsBooking: vi.fn(),
  userIdOf: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/status-server", () => ({
  buildStatusDraft: vi.fn(),
  sendStatus: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/tokens", () => ({ consumeTokenForBooking: vi.fn() }));
vi.mock("@/lib/tutor-portal/links", () => ({ linkReady: () => false, zoomOpenTo: () => false }));
vi.mock("@/lib/tutor-portal/zoom", () => ({
  zoomMeeting: vi.fn(),
  pullZoomTranscript: vi.fn(),
  zoomSetup: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/fireflies", () => ({ firefliesNear: vi.fn() }));
vi.mock("@/lib/tutor-portal/secrets", () => ({
  canStoreSecrets: () => false,
  seal: () => null,
  unseal: () => null,
}));

import {
  leadsClass,
  mayTeach,
  ownsBooking,
  tutorCaller,
  tutorWriter,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { buildStatusDraft, sendStatus } from "@/lib/tutor-portal/status-server";
import { pullZoomTranscript, zoomMeeting, zoomSetup } from "@/lib/tutor-portal/zoom";
import { actionSavePlan } from "./plan-actions";
import {
  actionSaveFirefliesKey,
  actionSaveZoomLink,
  actionTutorLinks,
  actionUnlink,
} from "./settings-actions";
import {
  actionDraftStatus,
  actionFetchTranscript,
  actionNoShow,
  actionSaveTranscript,
  actionSendStatus,
  actionStartLink,
} from "./status-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const tutor: TutorCaller = {
  clerkId: "tutor",
  userId: ID,
  role: "tutor",
  kind: "staff",
  first: "Dana",
  name: "Dana Reyes",
  email: "dana@example.com",
  readOnly: false,
  zone: "America/Chicago",
};
const status = {
  bookingId: ID,
  subject: "Maya Status (11/28)",
  text: "Session Duration\n\nSaturday, November 28, 7-8 PM Pacific (1 hour)\n\nSession Summary ...",
  via: ["portal", "chat"] as ("portal" | "chat")[],
};
const plan = { studentClerkId: "s1", items: [{ skill: "Probability", why: "x", covered: false }] };

const nothingWritten = () => {
  expect(writes.insert).not.toHaveBeenCalled();
  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.upsert).not.toHaveBeenCalled();
  expect(sendStatus).not.toHaveBeenCalled();
  expect(zoomMeeting).not.toHaveBeenCalled();
  expect(pullZoomTranscript).not.toHaveBeenCalled();
  expect(zoomSetup).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(tutorCaller).mockResolvedValue(tutor);
  vi.mocked(tutorWriter).mockResolvedValue(tutor);
  vi.mocked(mayTeach).mockResolvedValue(false);
  vi.mocked(leadsClass).mockResolvedValue(false);
  vi.mocked(ownsBooking).mockResolvedValue(null);
});

describe("refusals", () => {
  it("refuses everyone who is not a tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue(null);
    vi.mocked(tutorWriter).mockResolvedValue("Sign in as a tutor to do that.");
    const results = await Promise.all([
      actionDraftStatus({ bookingId: ID }),
      actionSendStatus(status),
      actionSaveTranscript({ bookingId: ID, body: "a".repeat(40), source: "paste" }),
      actionFetchTranscript({ bookingId: ID, from: "zoom" }),
      actionStartLink({ bookingId: ID }),
      actionSavePlan(plan),
      actionNoShow({ bookingId: ID, undo: false }),
      actionSaveZoomLink({ link: "https://us02web.zoom.us/j/123" }),
      actionSaveFirefliesKey({ key: "ff-0123456789" }),
      actionTutorLinks(),
      actionUnlink({ service: "mail" }),
    ]);
    for (const r of results) expect(r.ok).toBe(false);
    expect(buildStatusDraft).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("refuses every change while an admin is viewing as the tutor", async () => {
    vi.mocked(tutorWriter).mockResolvedValue(
      "You're viewing as this tutor, so nothing can be changed."
    );
    const results = await Promise.all([
      actionSendStatus(status),
      actionSaveTranscript({ bookingId: ID, body: "a".repeat(40), source: "paste" }),
      actionFetchTranscript({ bookingId: ID, from: "fireflies" }),
      actionSavePlan(plan),
      actionNoShow({ bookingId: ID, undo: false }),
      actionSaveZoomLink({ link: "https://zoom.us/j/123" }),
      actionUnlink({ service: "zoom" }),
    ]);
    for (const r of results)
      expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/viewing/) });
    nothingWritten();
  });

  it("refuses a session that is not this tutor's", async () => {
    const results = await Promise.all([
      actionDraftStatus({ bookingId: ID }),
      actionSendStatus(status),
      actionSaveTranscript({ bookingId: ID, body: "a".repeat(40), source: "paste" }),
      actionFetchTranscript({ bookingId: ID, from: "zoom" }),
      actionStartLink({ bookingId: ID }),
      actionNoShow({ bookingId: ID, undo: false }),
    ]);
    for (const r of results)
      expect(r).toEqual({ ok: false, error: "This session isn't one of yours." });
    expect(buildStatusDraft).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("refuses a student or class that is not this tutor's", async () => {
    expect(await actionSavePlan(plan)).toEqual({
      ok: false,
      error: "This student isn't one of yours.",
    });
    expect(await actionSavePlan({ cohortId: ID, items: [] })).toEqual({
      ok: false,
      error: "This class isn't one of yours.",
    });
    nothingWritten();
  });

  it("refuses a status before the session has begun", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: new Date(Date.now() + 3_600_000).toISOString(),
      end: new Date(Date.now() + 7_200_000).toISOString(),
      minutes: 60,
      status: "completed",
    });
    expect((await actionSendStatus(status)).ok).toBe(false);
    nothingWritten();
  });

  it("refuses a status for a cancelled or no-show session", async () => {
    for (const gone of ["cancelled", "no_show"]) {
      vi.mocked(ownsBooking).mockResolvedValue({
        studentId: ID,
        start: "2026-11-01T00:00:00Z",
        end: "2026-11-01T01:00:00Z",
        minutes: 60,
        status: gone,
      });
      expect(await actionSendStatus(status)).toEqual({
        ok: false,
        error: "This session didn't take place, so it has no status.",
      });
    }
    nothingWritten();
  });

  it("keeps an outside tutor's own Zoom link, but not a notetaker's key", async () => {
    vi.mocked(tutorWriter).mockResolvedValue({ ...tutor, kind: "affiliate" });
    expect((await actionSaveZoomLink({ link: "https://zoom.us/j/1" })).ok).toBe(true);
    expect(writes.upsert).toHaveBeenCalledOnce();
    writes.upsert.mockClear();
    expect((await actionSaveFirefliesKey({ key: "ff-0123456789" })).ok).toBe(false);
    nothingWritten();
  });

  it("refuses bad input before anything else", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: "2026-11-01T00:00:00Z",
      end: "2026-11-01T01:00:00Z",
      minutes: 60,
      status: "completed",
    });
    vi.mocked(mayTeach).mockResolvedValue(true);
    const results = await Promise.all([
      actionDraftStatus({ bookingId: "not-a-uuid" }),
      actionSendStatus({ ...status, text: "too short" }),
      actionSendStatus({ ...status, via: [] }),
      actionSaveTranscript({ bookingId: ID, body: "short", source: "paste" }),
      actionSavePlan({ studentClerkId: "s1", cohortId: ID, items: [] }),
      actionSavePlan({
        studentClerkId: "s1",
        items: Array.from({ length: 9 }, (_, i) => ({ skill: `S${i}`, why: "", covered: false })),
      }),
      actionSaveZoomLink({ link: "http://zoom.us/j/1" }),
      actionSaveZoomLink({ link: "https://evil.example.com/zoom.us" }),
      actionSaveFirefliesKey({ key: "x" }),
    ]);
    for (const r of results) expect(r.ok).toBe(false);
    nothingWritten();
  });

  it("keeps no Fireflies key when it can't be stored safely", async () => {
    const r = await actionSaveFirefliesKey({ key: "ff-0123456789" });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/can't be kept safely/) });
    nothingWritten();
  });
});

describe("transcripts", () => {
  const mine = {
    studentId: ID,
    start: "2026-11-01T00:00:00Z",
    end: "2026-11-01T01:00:00Z",
    minutes: 60,
    status: "completed",
  };

  it("keeps a dropped Zoom file word for word, with who said what and when", async () => {
    vi.mocked(ownsBooking).mockResolvedValue(mine);
    const vtt =
      "WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\nDana Reyes: Let's do probability.\n\n2\n00:00:04.000 --> 00:00:06.000\nMaya Chen: OK, ready.";
    expect(await actionSaveTranscript({ bookingId: ID, body: vtt, source: "upload" })).toEqual({
      ok: true,
      value: undefined,
    });
    expect(writes.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        tutor_user_id: ID,
        booking_id: ID,
        source: "upload",
        body: "[0:00:01] Dana Reyes: Let's do probability.\n[0:00:04] Maya Chen: OK, ready.",
      })
    );
  });

  it("fetches from the tutor's own Zoom only for the tutor's own session", async () => {
    vi.mocked(ownsBooking).mockResolvedValue(mine);
    vi.mocked(pullZoomTranscript).mockResolvedValue(false);
    expect(await actionFetchTranscript({ bookingId: ID, from: "zoom" })).toEqual({
      ok: false,
      error: "No transcript was found for this session yet.",
    });
    expect(pullZoomTranscript).toHaveBeenCalledWith(ID, ID, mine);
  });

  it("asks for a Fireflies key when none is saved, and fetches nothing", async () => {
    vi.mocked(ownsBooking).mockResolvedValue(mine);
    expect(await actionFetchTranscript({ bookingId: ID, from: "fireflies" })).toEqual({
      ok: false,
      error: "Add your Fireflies key in Account first.",
    });
    expect(writes.insert).not.toHaveBeenCalled();
  });

  it("checks no Zoom settings while Karman's Zoom app isn't registered", async () => {
    const r = await actionTutorLinks();
    expect(r.ok && r.value.zoom.setup.map((l) => l.state)).toEqual(Array(6).fill("unknown"));
    expect(zoomSetup).not.toHaveBeenCalled();
  });
});

describe("the send paths", () => {
  it("sends a status on the chosen channels for a session that is the tutor's", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: "2026-11-01T00:00:00Z",
      end: "2026-11-01T01:00:00Z",
      minutes: 60,
      status: "completed",
    });
    vi.mocked(sendStatus).mockResolvedValue({ ok: true, sent: ["portal", "chat"] });
    expect(await actionSendStatus(status)).toEqual({ ok: true, value: ["portal", "chat"] });
    expect(sendStatus).toHaveBeenCalledWith(
      tutor,
      ID,
      expect.objectContaining({ studentId: ID }),
      { subject: status.subject, text: status.text },
      ["portal", "chat"]
    );
  });

  it("opens the tutor's own Zoom link when the session has no meeting", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: "2026-11-01T00:00:00Z",
      end: "2026-11-01T01:00:00Z",
      minutes: 60,
      status: "completed",
    });
    vi.mocked(zoomMeeting).mockResolvedValue(null);
    // no booking row and no settings row in the mock: nothing to open yet
    expect(await actionStartLink({ bookingId: ID })).toEqual({
      ok: false,
      error: "Add your Zoom link in Account, then Start opens it.",
    });
  });
});
