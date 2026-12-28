// The two requests that write a tutor's status: /api/tutor/status and /api/tutor/own-status.
import { beforeEach, describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  caller: vi.fn(),
  writer: vi.fn(),
  owns: vi.fn(),
  build: vi.fn(),
  own: vi.fn(),
  after: vi.fn(),
  allowed: true,
}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: h.after,
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: h.caller,
  tutorWriter: h.writer,
  ownsBooking: h.owns,
}));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => h.allowed }));
vi.mock("@/lib/tutor-portal/status-server", () => ({ buildStatusDraft: h.build }));
vi.mock("@/lib/tutor-portal/own-status", () => ({ writeOwnStatus: h.own }));
import { POST as ownStatus } from "../own-status/route";
import { POST as status } from "./route";

const ID = "11111111-1111-4111-8111-111111111111";
const dana = { clerkId: "t", userId: "u", kind: "staff", readOnly: false };
const priya = { ...dana, kind: "affiliate" };
const booking = { studentId: "s", start: "", end: "", minutes: 60, status: "completed" };
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://karmanprep.com/api/tutor/status", {
    method: "POST",
    body: JSON.stringify(body),
    headers,
  });
const elsewhere = { origin: "https://elsewhere.com" };
const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

beforeEach(() => {
  vi.clearAllMocks();
  h.allowed = true;
  h.caller.mockResolvedValue(dana);
  h.writer.mockResolvedValue(priya);
  h.owns.mockResolvedValue(booking);
  h.build.mockResolvedValue({ text: "Draft" });
  h.own.mockResolvedValue("Written.");
});

describe("a Private session's status", () => {
  it("is drafted for its own tutor, and finished even if they leave the page", async () => {
    const res = await status(req({ bookingId: ID, reviewed: 2, fresh: true }));
    expect(await res.json()).toEqual({ ok: true, value: { text: "Draft" } });
    expect(h.build).toHaveBeenCalledWith(dana, ID, booking, 2, { fresh: true });
    expect(h.after).toHaveBeenCalledOnce();
  });

  it("is never written again by an admin only viewing", async () => {
    h.caller.mockResolvedValue({ ...dana, readOnly: true });
    await status(req({ bookingId: ID, fresh: true }));
    expect(h.build.mock.calls[0][4]).toEqual({ fresh: false });
  });

  it("is refused from another site, in a wrong form, signed out, too often, and to another tutor", async () => {
    expect((await status(req({ bookingId: ID }, elsewhere))).status).toBe(403);
    expect((await status(req({ bookingId: "x" }))).status).toBe(400);
    h.owns.mockResolvedValueOnce(null);
    expect(await (await status(req({ bookingId: ID }))).json()).toEqual({
      ok: false,
      error: "This session isn't one of yours.",
    });
    h.allowed = false;
    expect((await status(req({ bookingId: ID }))).status).toBe(429);
    h.caller.mockResolvedValue(null);
    expect((await status(req({ bookingId: ID }))).status).toBe(401);
    expect(h.build).not.toHaveBeenCalled();
  });

  it("names an error without what was said in the session", async () => {
    h.build.mockRejectedValue(new Error("Maya said"));
    const res = await status(req({ bookingId: ID }));
    expect([res.status, (await res.json()).ok]).toEqual([500, false]);
    expect(JSON.stringify(quiet.mock.calls)).not.toContain("Maya");
  });
});

describe("an outside tutor's status", () => {
  it("is what Zoom's transcript wrote, or nothing yet", async () => {
    expect(await (await ownStatus(req({ sessionId: ID }))).json()).toEqual({
      ok: true,
      value: "Written.",
    });
    expect(h.own).toHaveBeenCalledWith(priya, ID);
    expect(h.after).toHaveBeenCalledOnce();
    h.own.mockRejectedValue(new Error("no"));
    expect(await (await ownStatus(req({ sessionId: ID }))).json()).toEqual({
      ok: true,
      value: null,
    });
  });

  it("is not written for another site, a wrong form, someone viewing, or a Karman tutor", async () => {
    expect((await ownStatus(req({ sessionId: ID }, elsewhere))).status).toBe(403);
    expect((await ownStatus(req({}))).status).toBe(400);
    h.writer.mockResolvedValueOnce("You're viewing as this tutor.");
    expect((await ownStatus(req({ sessionId: ID }))).status).toBe(403);
    h.writer.mockResolvedValueOnce(dana);
    expect((await (await ownStatus(req({ sessionId: ID }))).json()).value).toBeNull();
    expect(h.own).not.toHaveBeenCalled();
  });
});
