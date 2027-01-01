// The slow parts of a status, each refused to anyone but the session's own tutor: signed out, an admin only
// viewing, someone else's session, bad input, another site. Invented names only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  caller: vi.fn(),
  writer: vi.fn(),
  owns: vi.fn(),
  build: vi.fn(),
  zoom: vi.fn(),
  said: null as string | null,
  own: vi.fn(),
  insert: vi.fn(),
  settings: null as object | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => {
  const q: Record<string, unknown> = {};
  q.select = q.eq = () => q;
  q.maybeSingle = async () => ({ data: m.settings, error: null });
  q.insert = async (row: unknown) => (m.insert(row), { error: null });
  return { createAdminClient: () => ({ from: () => q }) };
});
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: m.caller,
  tutorWriter: m.writer,
  ownsBooking: m.owns,
  mayTeach: vi.fn(async () => false),
}));
vi.mock("@/lib/tutor-portal/status-server", () => ({ buildStatusDraft: m.build }));
vi.mock("@/lib/tutor-portal/zoom", () => ({ pullZoomTranscript: m.zoom }));
vi.mock("@/lib/tutor-portal/own-status", () => ({ writeOwnStatus: m.own }));
vi.mock("@/lib/tutor-portal/own-sessions", () => ({ ownTranscript: async () => m.said }));
vi.mock("@/lib/tutor-portal/fireflies", () => ({ firefliesNear: vi.fn() }));
vi.mock("@/lib/tutor-portal/secrets", () => ({ unseal: () => null }));

import { POST } from "./route";

const ID = "11111111-1111-4111-8111-111111111111";
const tutor = { userId: ID, kind: "staff", readOnly: false };
const booking = {
  studentId: ID,
  start: new Date(Date.now() - 7_200_000).toISOString(),
  end: new Date(Date.now() - 3_600_000).toISOString(),
};
const ask = async (body: unknown, origin = "https://karman.test") => {
  const res = await POST(
    new Request("https://karman.test/api/tutor/status", {
      method: "POST",
      headers: { origin, host: "karman.test", "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );
  return { status: res.status, ...((await res.json()) as { ok: boolean; error?: string }) };
};
const draft = { ask: "draft", bookingId: ID };
const zoom = { ask: "transcript", bookingId: ID, from: "zoom" };
const own = { ask: "own", sessionId: ID };
const nothing = () => {
  for (const f of [m.build, m.zoom, m.own, m.insert]) expect(f).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  m.settings = null;
  m.caller.mockResolvedValue(tutor);
  m.writer.mockResolvedValue(tutor);
  m.owns.mockResolvedValue(booking);
});

describe("refusals", () => {
  it("another site, and bad input", async () => {
    expect((await ask(draft, "https://elsewhere.test")).status).toBe(403);
    for (const bad of [
      null,
      { ...draft, bookingId: "not-a-uuid" },
      { ...zoom, from: "dropbox" },
      { ask: "send", bookingId: ID },
      { ...draft, readOnly: false },
    ])
      expect((await ask(bad)).status).toBe(400);
    nothing();
  });

  it("anyone who is not a tutor", async () => {
    m.caller.mockResolvedValue(null);
    m.writer.mockResolvedValue("Sign in as a tutor to do that.");
    for (const a of [draft, zoom, own]) expect((await ask(a)).ok).toBe(false);
    nothing();
  });

  it("a session that is not this tutor's", async () => {
    m.owns.mockResolvedValue(null);
    for (const a of [draft, zoom])
      expect(await ask(a)).toMatchObject({
        ok: false,
        error: "This session isn't one of yours.",
      });
    nothing();
  });

  it("a session from long ago, once its student is someone else's", async () => {
    const day = new Date(Date.now() - 30 * 86_400_000).toISOString();
    m.owns.mockResolvedValue({ ...booking, start: day, end: day });
    expect(await ask(draft)).toMatchObject({
      ok: false,
      error: "This session isn't one of yours.",
    });
    nothing();
  });

  it("a draft for a session that has not begun, and not for one begun some minutes early", async () => {
    const from = (min: number) => ({
      ...booking,
      start: new Date(Date.now() + min * 60_000).toISOString(),
      end: new Date(Date.now() + (min + 60) * 60_000).toISOString(),
    });
    m.owns.mockResolvedValue(from(7 * 24 * 60));
    expect(await ask(draft)).toMatchObject({
      ok: false,
      error: "The status is written once the session has begun.",
    });
    nothing();
    m.owns.mockResolvedValue(from(9));
    m.build.mockResolvedValue({ text: "Written." });
    expect((await ask(draft)).ok).toBe(true);
  });

  it("changes nothing while an admin only views as the tutor", async () => {
    m.writer.mockResolvedValue("You're viewing as this tutor, so nothing can be changed.");
    expect((await ask(zoom)).error).toMatch(/viewing/);
    expect((await ask(own)).error).toMatch(/viewing/);
    nothing();
    m.caller.mockResolvedValue({ ...tutor, readOnly: true });
    m.build.mockResolvedValue({ text: "Kept." });
    expect((await ask({ ...draft, fresh: true })).ok).toBe(true);
    expect(m.build.mock.calls[0][4]).toEqual({ fresh: false, viewing: true });
  });
});

describe("answers", () => {
  it("the draft of the tutor's own session", async () => {
    m.build.mockResolvedValue({ text: "Written." });
    expect(await ask({ ...draft, reviewed: 3, fresh: true })).toMatchObject({
      ok: true,
      value: { text: "Written." },
    });
    expect(m.build).toHaveBeenCalledWith(tutor, ID, booking, 3, { fresh: true, viewing: false });
  });

  it("whether Zoom had a transcript, and what is missing for Fireflies", async () => {
    m.zoom.mockResolvedValue(false);
    expect((await ask(zoom)).error).toBe(
      "Zoom isn't connected any more. Connect it again in Account."
    );
    m.settings = { zoom_connected_at: "2026-12-01T00:00:00Z" };
    expect((await ask(zoom)).error).toBe("No transcript was found for this session yet.");
    expect(m.zoom).toHaveBeenCalledWith(ID, ID, booking);
    expect((await ask({ ...zoom, from: "fireflies" })).error).toBe(
      "Add your Fireflies key in Account first."
    );
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("an outside tutor's status, or nothing yet", async () => {
    expect(await ask(own)).toMatchObject({ ok: true, value: { text: null, heard: false } }); // a Karman tutor has none
    expect(m.own).not.toHaveBeenCalled();
    m.writer.mockResolvedValue({ ...tutor, kind: "affiliate" });
    m.own.mockResolvedValue("Written.");
    expect(await ask(own)).toMatchObject({ ok: true, value: { text: "Written.", heard: true } });
    m.own.mockRejectedValue(new Error("no"));
    expect(await ask(own)).toMatchObject({ ok: true, value: { text: null, heard: false } });
  });

  it("a plain sentence when it breaks, never the error's words", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.build.mockRejectedValue(new Error("what a student said"));
    const r = await ask(draft);
    expect(r.status).toBe(500);
    expect(JSON.stringify(r)).not.toContain("student said");
  });
});
