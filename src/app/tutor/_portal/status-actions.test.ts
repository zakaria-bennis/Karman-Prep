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
vi.mock("@/lib/tutor-portal/links", () => ({
  linkReady: () => false,
  zoomMeeting: vi.fn(),
  zoomTranscript: vi.fn(),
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
import { zoomMeeting } from "@/lib/tutor-portal/links";
import { actionAutoHomework, actionSavePlan } from "./plan-actions";
import {
  actionSaveFirefliesKey,
  actionSaveZoomLink,
  actionTutorLinks,
  actionUnlink,
} from "./settings-actions";
import {
  actionDraftStatus,
  actionFetchTranscript,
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
  text: "Session Duration\n\nSaturday, November 28, 7–8 PM Pacific (1 hour)\n\nSession Summary ...",
  via: ["portal", "chat"] as ("portal" | "chat")[],
};
const plan = { studentClerkId: "s1", items: [{ skill: "Probability", why: "x", covered: false }] };

const nothingWritten = () => {
  expect(writes.insert).not.toHaveBeenCalled();
  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.upsert).not.toHaveBeenCalled();
  expect(sendStatus).not.toHaveBeenCalled();
  expect(zoomMeeting).not.toHaveBeenCalled();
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
      actionAutoHomework({ studentClerkId: "s1", on: true }),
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
      actionFetchTranscript({ bookingId: ID, from: "fireflies", key: "ff-0123456789" }),
      actionSavePlan(plan),
      actionAutoHomework({ studentClerkId: "s1", on: true }),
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
    expect((await actionAutoHomework({ studentClerkId: "s1", on: true })).ok).toBe(false);
    nothingWritten();
  });

  it("refuses a status before the session has begun", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: new Date(Date.now() + 3_600_000).toISOString(),
      end: new Date(Date.now() + 7_200_000).toISOString(),
      minutes: 60,
    });
    expect((await actionSendStatus(status)).ok).toBe(false);
    nothingWritten();
  });

  it("refuses an affiliate tutor's Zoom and Fireflies settings", async () => {
    vi.mocked(tutorWriter).mockResolvedValue({ ...tutor, kind: "affiliate" });
    expect((await actionSaveZoomLink({ link: "https://zoom.us/j/1" })).ok).toBe(false);
    expect((await actionSaveFirefliesKey({ key: "ff-0123456789" })).ok).toBe(false);
    nothingWritten();
  });

  it("refuses bad input before anything else", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: "2026-11-01T00:00:00Z",
      end: "2026-11-01T01:00:00Z",
      minutes: 60,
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

describe("the send paths", () => {
  it("sends a status on the chosen channels for a session that is the tutor's", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: "2026-11-01T00:00:00Z",
      end: "2026-11-01T01:00:00Z",
      minutes: 60,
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
    });
    vi.mocked(zoomMeeting).mockResolvedValue(null);
    // no booking row and no settings row in the mock: nothing to open yet
    expect(await actionStartLink({ bookingId: ID })).toEqual({
      ok: false,
      error: "Add your Zoom link in Account, then Start opens it.",
    });
  });
});
