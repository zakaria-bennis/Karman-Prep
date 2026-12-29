// Connecting a tutor's calendar: only the tutor who began it, in the same browser, in time, with the calendar
// permission given. Stand-ins for Google and Microsoft.
import { createHash, randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ caller: null as unknown, connect: vi.fn(), soon: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-portal/access", () => ({ tutorCaller: async () => m.caller }));
vi.mock("@/lib/tutor-calendar/connection", () => ({
  connectCalendar: m.connect,
  calendarSoon: m.soon,
}));

import { GET as callback } from "./[provider]/callback/route";
import { GET as start } from "./[provider]/start/route";

const HOST = "https://karmanprep.com";
const SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const priya = { kind: "affiliate", readOnly: false, userId: "u-priya" };
const at = (provider: string) => ({ params: Promise.resolve({ provider }) });
const press = async (provider = "google") => {
  const res = await start(
    new NextRequest(`${HOST}/api/tutor/calendar/${provider}/start`),
    at(provider)
  );
  return { to: new URL(res.headers.get("location")!), cookie: res.cookies.get("kp-calendar") };
};
const comeBack = async (q: Record<string, string>, cookie?: string, provider = "google") => {
  const req = new NextRequest(
    `${HOST}/api/tutor/calendar/${provider}/callback?${new URLSearchParams(q)}`
  );
  if (cookie) req.cookies.set("kp-calendar", cookie);
  const res = await callback(req, at(provider));
  return new URL(res.headers.get("location")!).searchParams.get("calendar");
};
const token = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("TUTOR_SECRETS_KEY", randomBytes(32).toString("base64"));
  for (const p of ["GOOGLE", "MICROSOFT"]) {
    vi.stubEnv(`${p}_CALENDAR_CLIENT_ID`, "id");
    vi.stubEnv(`${p}_CALENDAR_CLIENT_SECRET`, "secret");
  }
  m.caller = priya;
  m.connect.mockResolvedValue(true);
  const claims = Buffer.from(JSON.stringify({ email: "priya@example.com" })).toString("base64url");
  token.mockImplementation(async () =>
    Response.json({
      access_token: "a",
      refresh_token: "r",
      expires_in: 3600,
      scope: `openid ${SCOPE}`,
      id_token: `x.${claims}.y`,
    })
  );
  vi.stubGlobal("fetch", token);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("connecting a calendar", () => {
  it("asks for the calendar alone, never the mail", async () => {
    const g = await press();
    expect(g.to.searchParams.get("scope")).toBe(`openid email ${SCOPE}`);
    const o = await press("microsoft");
    expect(o.to.searchParams.get("scope")).toBe(
      "openid profile offline_access https://graph.microsoft.com/Calendars.ReadWrite"
    );
    expect(g.cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax" });
    expect(g.cookie!.value).not.toContain(g.to.searchParams.get("state")!);
  });

  it("keeps it for the tutor who began, and starts on their sessions", async () => {
    const { to, cookie } = await press();
    const state = to.searchParams.get("state")!;
    expect(await comeBack({ code: "c", state }, cookie!.value)).toBe("done");
    expect(m.connect).toHaveBeenCalledWith(
      "u-priya",
      "google",
      expect.objectContaining({ refresh: "r" }),
      "priya@example.com"
    );
    expect(m.soon).toHaveBeenCalledWith("u-priya");
    const sent = token.mock.calls[0][1].body as URLSearchParams;
    expect(createHash("sha256").update(sent.get("code_verifier")!).digest("base64url")).toBe(
      to.searchParams.get("code_challenge")
    );
  });

  it("keeps nothing for anyone else, another state, another provider, or too late", async () => {
    const { to, cookie } = await press();
    const state = to.searchParams.get("state")!;
    const good = { code: "c", state };
    expect(await comeBack(good)).toBe("failed");
    expect(await comeBack({ ...good, state: "other" }, cookie!.value)).toBe("failed");
    expect(await comeBack(good, `${cookie!.value}x`)).toBe("failed");
    expect(await comeBack(good, cookie!.value, "microsoft")).toBe("failed");
    expect(await comeBack(good, cookie!.value, "dropbox")).toBe("failed");
    for (const caller of [
      null,
      { ...priya, userId: "u-other" },
      { ...priya, readOnly: true },
      { ...priya, kind: "staff" },
    ]) {
      m.caller = caller;
      expect(await comeBack(good, cookie!.value)).toBe("failed");
    }
    m.caller = priya;
    vi.useFakeTimers({ now: Date.now() + 11 * 60_000 });
    expect(await comeBack(good, cookie!.value)).toBe("failed");
    expect(token).not.toHaveBeenCalled();
    expect(m.connect).not.toHaveBeenCalled();
  });

  it("says why: a no, the box left out, or a failure", async () => {
    expect(await comeBack({ error: "access_denied", state: "s" })).toBe("no");
    const { to, cookie } = await press();
    const good = { code: "c", state: to.searchParams.get("state")! };
    token.mockResolvedValueOnce(
      Response.json({ access_token: "a", refresh_token: "r", scope: "openid" })
    );
    expect(await comeBack(good, cookie!.value)).toBe("unticked");
    token.mockResolvedValueOnce(Response.json({ error: "invalid_client" }, { status: 401 }));
    expect(await comeBack(good, cookie!.value)).toBe("failed");
    expect(m.connect).not.toHaveBeenCalled();
  });

  it("goes nowhere while it isn't set up, or for an admin only looking", async () => {
    m.caller = { ...priya, readOnly: true };
    expect((await press()).to.searchParams.get("calendar")).toBe("failed");
    m.caller = priya;
    vi.stubEnv("GOOGLE_CALENDAR_CLIENT_SECRET", "");
    expect((await press()).to.searchParams.get("calendar")).toBe("failed");
    vi.stubEnv("TUTOR_SECRETS_KEY", "");
    const { to, cookie } = await press("microsoft");
    expect(to.searchParams.get("calendar")).toBe("failed");
    expect(cookie).toBeUndefined();
  });
});

it("comes back to the setup when that is where Connect was pressed", async () => {
  const back = async (place: boolean) => {
    const req = new NextRequest(`${HOST}/api/tutor/calendar/google/callback?error=access_denied`);
    if (place) req.cookies.set("kp-tutor-setup", "1");
    const res = await callback(req, at("google"));
    return new URL(res.headers.get("location")!).searchParams.get("setup");
  };
  expect(await back(true)).toBe("google");
  expect(await back(false)).toBeNull();
  const res = await start(
    new NextRequest(`${HOST}/api/tutor/calendar/google/start?from=setup`),
    at("google")
  );
  expect(res.cookies.get("kp-tutor-setup")).toMatchObject({ value: "1", httpOnly: true });
});
