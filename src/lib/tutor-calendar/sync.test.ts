// A tutor's calendar against stand-ins for Google and Microsoft: nothing twice, nothing missing, whatever fails.
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("the real database");
  },
}));

import { LOOK_EVERY_MS } from "@/lib/tutor-connections/health";
import { fakeProvider, fakeStore } from "./fakes";
import type { PlannedSession } from "./plan";
import { openTokens, PROVIDERS, sealTokens } from "./sign-in";
import { runCalendar, runDueCalendars } from "./sync";

const DAY = 86_400_000;
// one moment for the file: the same session is the same time however often it is asked for
const BEGAN = Date.now();
const inDays = (n: number) => new Date(BEGAN + n * DAY).toISOString();
const session = (id: number, days: number): PlannedSession => ({
  id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
  studentId: "ethan",
  start: inDays(days),
  minutes: 60,
  link: "https://zoom.us/j/1",
});

beforeEach(() => {
  vi.stubEnv("TUTOR_SECRETS_KEY", randomBytes(32).toString("base64"));
  for (const p of ["GOOGLE", "MICROSOFT"]) {
    vi.stubEnv(`${p}_CALENDAR_CLIENT_ID`, "id");
    vi.stubEnv(`${p}_CALENDAR_CLIENT_SECRET`, "secret");
  }
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(PROVIDERS)("%s", (provider) => {
  const setUp = (expires = Date.now() + 3_600_000) => {
    const far = fakeProvider(provider);
    vi.stubGlobal("fetch", far.fetch);
    const token_enc = sealTokens({ refresh: "refresh-1", access: "access-1", expires });
    const { world, store } = fakeStore({ provider, token_enc });
    const run = () => runCalendar(world.row!, store);
    const starts = () =>
      far
        .shown()
        .map((e) => (e.body.start as { dateTime: string }).dateTime.slice(0, 19))
        .sort();
    const wanted = () => world.sessions.map((s) => s.start.slice(0, 19)).sort();
    return { far, world, store, run, starts, wanted };
  };

  it("puts every coming session in a calendar of its own, then asks for nothing more", async () => {
    const t = setUp();
    t.world.sessions = Array.from({ length: 30 }, (_, i) => session(i, i + 1));
    await t.run();
    expect([...t.far.calendars.values()]).toEqual(["Karman"]);
    expect(t.starts()).toEqual(t.wanted());
    expect(t.world.next!.getTime()).toBeGreaterThan(Date.now() + LOOK_EVERY_MS - 60_000);
    expect(t.world.row).toMatchObject({
      checked_at: expect.any(String),
      sent_at: expect.any(String),
    });
    t.far.calls.length = 0;
    await t.run();
    expect(t.far.calls).toEqual([]);
  });

  it("sends no one an invitation, and says only the first name and the link", async () => {
    const t = setUp();
    t.world.sessions = [session(1, 1)];
    await t.run();
    const said = JSON.stringify(t.far.events[0].body);
    expect(said).toContain("SAT with Ethan");
    expect(said).toContain("https://zoom.us/j/1");
    expect(said).not.toMatch(/attendee|score|priya/i);
  });

  it("follows a move and a cancel", async () => {
    const t = setUp();
    t.world.sessions = [session(1, 1), session(2, 8), session(3, 15)];
    await t.run();
    t.world.sessions = [session(1, 2), session(3, 15)];
    t.far.calls.length = 0;
    await t.run();
    expect(t.starts()).toEqual(t.wanted());
    // one each for the two that changed
    expect(t.far.calls).toHaveLength(2);
  });

  it("makes nothing twice when an answer never comes", async () => {
    const t = setUp();
    t.world.sessions = [session(1, 1), session(2, 8), session(3, 15), session(4, 22)];
    let stalled = 0;
    t.far.state.fail = (method, path) =>
      method === "POST" && path.includes("events") && (stalled += 1) === 2 ? "stall" : null;
    await t.run();
    expect(t.world.row!.tries).toBe(1);
    expect(t.world.next!.getTime()).toBeLessThan(Date.now() + 2 * 60_000);
    t.far.state.fail = null;
    await t.run();
    expect(t.starts()).toEqual(t.wanted());
    expect(t.world.row!.tries).toBe(0);
  });

  it("brings back one the tutor deleted there only when it next changes", async () => {
    const t = setUp();
    t.world.sessions = [session(1, 1)];
    await t.run();
    t.far.events[0].gone = true;
    await t.run();
    expect(t.far.shown()).toHaveLength(0);
    t.world.sessions = [session(1, 3)];
    await t.run();
    expect(t.starts()).toEqual(t.wanted());
    // and canceling one already deleted there is fine
    t.far.shown()[0].gone = true;
    t.world.sessions = [];
    await t.run();
    expect(t.world.kept.size).toBe(0);
    expect(t.world.row!.tries).toBe(0);
  });

  it("asks the tutor to connect again when the Karman calendar was deleted there", async () => {
    const t = setUp();
    await t.run();
    t.far.calendars.clear();
    t.world.sessions = [session(1, 1)];
    await t.run();
    expect(t.world.row).toMatchObject({ state: "again", why: "deleted", token_enc: null });
  });

  it("gets a fresh way in when the old one ran out, and keeps it", async () => {
    const t = setUp(Date.now() - 1000);
    t.world.sessions = [session(1, 1)];
    await t.run();
    expect(t.starts()).toEqual(t.wanted());
    expect(openTokens(t.world.row!.token_enc)).toMatchObject({ refresh: "refresh-2" });
    // one refused before its time: renewed once, however many ask at once
    t.far.state.access = "changed";
    t.far.calls.length = 0;
    t.world.sessions = [session(1, 2), session(2, 3), session(3, 4)];
    await t.run();
    expect(t.far.calls.filter((c) => c === "token")).toHaveLength(1);
    expect(t.starts()).toEqual(t.wanted());
  });

  it("with nothing to change, still sees that Karman is let in and its calendar is there", async () => {
    const later = async (change: (t: ReturnType<typeof setUp>) => void) => {
      const t = setUp();
      await t.run();
      const old = new Date(BEGAN - DAY).toISOString();
      t.world.row = { ...t.world.row!, checked_at: old };
      t.far.calls.length = 0;
      change(t);
      await t.run();
      return { ...t.world.row!, calls: t.far.calls.length, was: old };
    };
    const fine = await later(() => undefined);
    expect(fine).toMatchObject({ state: "on", tries: 0, calls: 1 });
    expect(fine.checked_at).not.toBe(fine.was);
    expect(await later((t) => t.far.calendars.clear())).toMatchObject({ why: "deleted" });
    expect(
      await later((t) => Object.assign(t.far.state, { grant: false, access: "changed" }))
    ).toMatchObject({ state: "again", why: "refused" });
    // no answer is never "disconnected"
    const down = await later((t) => (t.far.state.fail = () => "stall"));
    expect(down).toMatchObject({ state: "on", tries: 1, checked_at: down.was });
  });

  it("asks the tutor to connect again when they took the permission back", async () => {
    const t = setUp();
    t.far.state.grant = false;
    t.far.state.access = "changed";
    t.world.sessions = [session(1, 1)];
    await t.run();
    expect(t.world.row).toMatchObject({ state: "again", why: "refused", token_enc: null });
  });

  it("waits as long as it is told to, and never loses its place", async () => {
    const t = setUp();
    t.world.sessions = [session(1, 1)];
    t.far.state.retryAfter = "600";
    t.far.state.fail = () => 429;
    await t.run();
    expect(t.world.next!.getTime()).toBeGreaterThan(Date.now() + 590_000);
    expect(t.world.row!.state).toBe("on");
    t.far.state.fail = () => 503;
    t.far.state.retryAfter = "";
    await t.run();
    expect(t.world.row!.tries).toBe(2);
    t.far.state.fail = null;
    await t.run();
    expect(t.starts()).toEqual(t.wanted());
  });

  it("one they won't take holds up no other", async () => {
    const t = setUp();
    await t.run();
    t.world.sessions = [session(1, 1), session(2, 2), session(3, 3)];
    let n = 0;
    t.far.state.fail = (method) => (method === "POST" && (n += 1) === 1 ? 400 : null);
    await t.run();
    expect(t.far.shown()).toHaveLength(2);
    expect(t.world.row).toMatchObject({ state: "on", tries: 1 });
  });

  it("stops when its time is up and goes on from there", async () => {
    const t = setUp();
    t.world.sessions = Array.from({ length: 30 }, (_, i) => session(i, i + 1));
    await runCalendar(t.world.row!, t.store, -1);
    expect(t.far.shown()).toHaveLength(0);
    expect(t.world.next!.getTime()).toBeLessThanOrEqual(Date.now());
    await t.run();
    expect(t.starts()).toEqual(t.wanted());
  });

  it("disconnected, or with the plan ended: the calendar comes out and the tokens go", async () => {
    for (const how of ["leaving", "ended"]) {
      const t = setUp();
      t.world.sessions = [session(1, 1)];
      await t.run();
      if (how === "ended") t.world.active = false;
      else t.world.row = { ...t.world.row!, state: "leaving" };
      await t.run();
      expect(t.far.calendars.size).toBe(0);
      expect(t.world.row).toBeNull();
      expect(t.far.revoked).toEqual(provider === "google" ? ["refresh-1"] : []);
    }
  });

  it("keeps the permission when the same account was connected anew", async () => {
    const t = setUp();
    t.world.sameAccount = true;
    t.world.row = { ...t.world.row!, state: "leaving" };
    await t.run();
    expect(t.far.revoked).toEqual([]);
    expect(t.world.row).toBeNull();
  });

  it("deletes the tokens even when the provider never answers", async () => {
    const t = setUp();
    await t.run();
    t.world.row = { ...t.world.row!, state: "leaving" };
    t.far.state.fail = () => 500;
    for (let i = 0; i < 8 && t.world.row; i += 1) await t.run();
    expect(t.world.row).toBeNull();
  });

  it("changes nothing when the sessions could not be read", async () => {
    const t = setUp();
    t.world.sessions = [session(1, 1)];
    await t.run();
    t.store.wanted = async () => {
      throw new Error("down");
    };
    await t.run();
    expect(t.far.shown()).toHaveLength(1);
    expect(t.world.row!.tries).toBe(1);
  });
});

it("Google's 403s: too many is waited out, a calendar no longer ours is made anew", async () => {
  const far = fakeProvider("google");
  vi.stubGlobal("fetch", far.fetch);
  const token_enc = sealTokens({ refresh: "r", access: "access-1", expires: Date.now() + DAY });
  const { world, store } = fakeStore({ provider: "google", token_enc, calendar_id: "cal-9" });
  world.sessions = [session(1, 1)];
  far.state.fail = () => 403;
  for (const [reason, state] of [
    ["rateLimitExceeded", "on"],
    ["accessNotConfigured", "on"],
    ["forbidden", "again"],
  ]) {
    far.state.failBody = { error: { errors: [{ reason }] } };
    await runCalendar(world.row!, store);
    expect(world.row!.state).toBe(state);
  }
});

it("leaves an Outlook calendar already named Karman alone", async () => {
  const far = fakeProvider("microsoft");
  far.calendars.set("theirs", "Karman");
  vi.stubGlobal("fetch", far.fetch);
  const token_enc = sealTokens({ refresh: "r", access: "access-1", expires: Date.now() + DAY });
  const { world, store } = fakeStore({ provider: "microsoft", token_enc });
  world.sessions = [session(1, 1)];
  await runCalendar(world.row!, store);
  expect([...far.calendars.values()]).toEqual(["Karman", "Karman sessions"]);
  expect(far.shown()[0].calendar).not.toBe("theirs");
});

it("asks the database nothing while no calendar is set up", async () => {
  vi.stubEnv("GOOGLE_CALENDAR_CLIENT_ID", "");
  vi.stubEnv("MICROSOFT_CALENDAR_CLIENT_ID", "");
  const { store } = fakeStore({});
  const claim = vi.spyOn(store, "claim");
  await runDueCalendars(store);
  expect(claim).not.toHaveBeenCalled();
});
