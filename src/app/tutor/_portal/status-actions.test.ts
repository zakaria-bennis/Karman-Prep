// Every refusal of the status, Zoom, plan and settings actions (the draft and the transcript are
// api/tutor/status/route.test.ts): signed out, an admin
// only viewing as the tutor, a session or student that is not this tutor's, and bad input. Nothing
// is written in any of these cases.
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), upsert: vi.fn() }));
vi.mock("server-only", () => ({}));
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
  sendStatus: vi.fn(),
  sendMissed: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/tutor-portal/links", () => ({ linkReady: () => false, zoomOpenTo: () => false }));
vi.mock("@/lib/tutor-portal/zoom", () => ({
  zoomMeeting: vi.fn(),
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
import { sendMissed, sendStatus } from "@/lib/tutor-portal/status-server";
import { zoomMeeting } from "@/lib/tutor-portal/zoom";
import { actionSavePlan } from "./plan-actions";
import {
  actionSaveFirefliesKey,
  actionSaveZoomLink,
  actionTutorLinks,
  actionUnlink,
} from "./settings-actions";
import { actionSendMissed, actionSendStatus, actionStartLink } from "./status-actions";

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
  expect(sendMissed).not.toHaveBeenCalled();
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

/** A real one: a meeting's number has 9 to 11 digits. */
const ZOOM = "https://us02web.zoom.us/j/12345678901";

describe("refusals", () => {
  it("refuses everyone who is not a tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue(null);
    vi.mocked(tutorWriter).mockResolvedValue("Sign in as a tutor to do that.");
    const results = await Promise.all([
      actionSendStatus(status),
      actionSendMissed({ bookingId: ID, email: "sam@example.com" }),
      actionStartLink({ bookingId: ID }),
      actionSavePlan(plan),
      actionSaveZoomLink({ link: ZOOM }),
      actionSaveFirefliesKey({ key: "ff-0123456789" }),
      actionTutorLinks(),
      actionUnlink({ service: "mail" }),
    ]);
    for (const r of results) expect(r.ok).toBe(false);
    nothingWritten();
  });

  it("refuses every change while an admin is viewing as the tutor", async () => {
    vi.mocked(tutorWriter).mockResolvedValue(
      "You're viewing as this tutor, so nothing can be changed."
    );
    const results = await Promise.all([
      actionSendStatus(status),
      actionSavePlan(plan),
      actionSaveZoomLink({ link: ZOOM }),
      actionUnlink({ service: "zoom" }),
    ]);
    for (const r of results)
      expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/viewing/) });
    nothingWritten();
  });

  it("refuses a session that is not this tutor's", async () => {
    const results = await Promise.all([
      actionSendStatus(status),
      actionSendMissed({ bookingId: ID, email: "sam@example.com" }),
      actionStartLink({ bookingId: ID }),
    ]);
    for (const r of results)
      expect(r).toEqual({ ok: false, error: "This session isn't one of yours." });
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
    for (const gone of ["cancelled", "no_show", "not_held"]) {
      vi.mocked(ownsBooking).mockResolvedValue({
        studentId: ID,
        start: new Date(Date.now() - 7_200_000).toISOString(),
        end: new Date(Date.now() - 3_600_000).toISOString(),
        minutes: 60,
        status: gone,
      });
      expect(await actionSendStatus(status)).toEqual({
        ok: false,
        error: "This session wasn't held, so it has no status.",
        over: "off",
      });
    }
    nothingWritten();
  });

  it("keeps an outside tutor's own Zoom link, but not a notetaker's key", async () => {
    vi.mocked(tutorWriter).mockResolvedValue({ ...tutor, kind: "affiliate" });
    expect((await actionSaveZoomLink({ link: ZOOM })).ok).toBe(true);
    expect(writes.upsert).toHaveBeenCalledOnce();
    writes.upsert.mockClear();
    expect((await actionSaveFirefliesKey({ key: "ff-0123456789" })).ok).toBe(false);
    nothingWritten();
  });

  it("refuses bad input before anything else", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: new Date(Date.now() - 7_200_000).toISOString(),
      end: new Date(Date.now() - 3_600_000).toISOString(),
      minutes: 60,
      status: "completed",
    });
    vi.mocked(mayTeach).mockResolvedValue(true);
    const results = await Promise.all([
      actionSendStatus({ ...status, text: "  \n " }),
      actionSendStatus({ ...status, via: [] }),
      actionSavePlan({ studentClerkId: "s1", cohortId: ID, items: [] }),
      actionSavePlan({
        studentClerkId: "s1",
        items: Array.from({ length: 9 }, (_, i) => ({ skill: `S${i}`, why: "", covered: false })),
      }),
      actionSaveZoomLink({ link: "https://zoom.us/j/1" }),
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
      start: new Date(Date.now() - 7_200_000).toISOString(),
      end: new Date(Date.now() - 3_600_000).toISOString(),
      minutes: 60,
      status: "completed",
    });
    vi.mocked(sendStatus).mockResolvedValue({ ok: true, sent: ["portal", "chat"] });
    expect(await actionSendStatus(status)).toEqual({
      ok: true,
      value: { sent: ["portal", "chat"], missed: [], homework: null },
    });
    expect(sendStatus).toHaveBeenCalledWith(
      tutor,
      ID,
      expect.objectContaining({ studentId: ID }),
      { subject: status.subject, text: status.text },
      ["portal", "chat"],
      expect.anything(),
      null
    );
    // a tutor may be brief
    expect((await actionSendStatus({ ...status, text: "Maya did well." })).ok).toBe(true);
    expect((await actionSendMissed({ bookingId: ID, email: "sam@example.com" })).ok).toBe(true);
    expect(sendMissed).toHaveBeenCalledWith(tutor, ID, ID, "sam@example.com");
  });

  it("opens the tutor's own Zoom link when the session has no meeting", async () => {
    vi.mocked(ownsBooking).mockResolvedValue({
      studentId: ID,
      start: new Date(Date.now() - 7_200_000).toISOString(),
      end: new Date(Date.now() - 3_600_000).toISOString(),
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
