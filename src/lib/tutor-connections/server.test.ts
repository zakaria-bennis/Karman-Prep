// Which connections each kind of tutor is shown, and which say Coming soon.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ calendar: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q: Record<string, unknown> = {};
    q.from = q.select = q.eq = () => q;
    q.maybeSingle = async () => ({ data: null, error: null });
    return q;
  },
}));
vi.mock("@/lib/tutor-calendar/connection", () => ({
  tutorCalendar: async () => m.calendar,
  checkCalendar: vi.fn(),
}));
import { connectionsOf } from "./server";

const outside = { userId: "a", kind: "affiliate", role: "affiliate_tutor" } as const;
const staff = { userId: "s", kind: "staff", role: "tutor" } as const;
const admin = { userId: "z", kind: "staff", role: "admin" } as const;
const seen = async (who: Parameters<typeof connectionsOf>[0]) =>
  (await connectionsOf(who))!.map((c) => `${c.service} ${c.health}`);

beforeEach(() => {
  // as on the live site: Zoom's keys, but its app not published, and no keys for Google or Outlook
  vi.stubEnv("TUTOR_SECRETS_KEY", Buffer.alloc(32, 7).toString("base64"));
  vi.stubEnv("ZOOM_OAUTH_CLIENT_ID", "id");
  vi.stubEnv("ZOOM_OAUTH_CLIENT_SECRET", "secret");
  vi.stubEnv("ZOOM_APP_PUBLISHED", "");
  for (const p of ["GOOGLE", "MICROSOFT"])
    for (const k of ["ID", "SECRET"]) vi.stubEnv(`${p}_CALENDAR_CLIENT_${k}`, "");
  m.calendar = null;
});
afterEach(() => void vi.unstubAllEnvs());

it("before the Zoom app is published, only Karman's own people can connect Zoom", async () => {
  expect(await seen(outside)).toEqual(["zoom soon", "google soon", "microsoft soon", "apple off"]);
  expect(await seen(staff)).toEqual(["zoom off", "apple off"]);
  expect(await seen(admin)).toEqual(["zoom off"]);
});

it("offers each once it can be used", async () => {
  vi.stubEnv("ZOOM_APP_PUBLISHED", "on");
  vi.stubEnv("GOOGLE_CALENDAR_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CALENDAR_CLIENT_SECRET", "secret");
  m.calendar = { offered: ["google"], linked: null };
  expect(await seen(outside)).toEqual(["zoom off", "google off", "microsoft soon", "apple off"]);
  m.calendar = {
    offered: ["google"],
    linked: { provider: "google", account: "p@example.com", state: "on", checkedAt: null },
  };
  expect((await seen(outside)).map((x) => x.split(" ")[0])).toEqual(["zoom", "google", "apple"]);
});

it("without Zoom's keys, nobody can", async () => {
  vi.stubEnv("ZOOM_OAUTH_CLIENT_ID", "");
  expect((await seen(staff))[0]).toBe("zoom soon");
});
