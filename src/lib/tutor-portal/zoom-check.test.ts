// The constant check on a tutor's Zoom, against a stand-in for Zoom and one row of tutor_settings in memory.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const world = vi.hoisted(() => ({ row: {} as Record<string, unknown> }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let change: Row | null = null;
      // judged as the change is made, as the database does
      const wants: ((r: Row) => boolean)[] = [];
      const want = (f: (r: Row) => boolean) => (wants.push(f), q);
      const result = () => {
        const fits = wants.every((f) => f(world.row));
        if (change && fits) world.row = { ...world.row, ...change };
        return { data: fits ? [{ ...world.row }] : [], error: null };
      };
      const q: Record<string, unknown> = {};
      const same = () => q;
      Object.assign(q, {
        select: same,
        order: same,
        limit: same,
        update: (r: Row) => ((change = r), q),
        eq: (k: string, v: unknown) => want((r) => r[k] === v),
        not: (k: string) => want((r) => r[k] != null),
        // "<column>.is.null,<column>.lt.<time>"
        or: (f: string) => {
          const [, column, time] = f.match(/,(\w+)\.lt\.(.+)$/)!;
          return want((r) => !r[column] || (r[column] as string) < time);
        },
        maybeSingle: async () => ({ data: result().data[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok),
      });
      return q;
    },
  }),
}));
vi.mock("./secrets", () => ({
  canStoreSecrets: () => true,
  seal: (s: string) => `S:${s}`,
  unseal: (s: string | null) => (s ? s.slice(2) : null),
}));

import { zoomHealth, type ZoomKept } from "@/lib/tutor-connections/health";
import { checkZoom, checkZooms } from "./zoom-check";

const health = () => zoomHealth(world.row as unknown as ZoomKept);
const later = () => (world.row = { ...world.row, zoom_tried_at: "2020-01-01T00:00:00Z" });
const MINUTE = 60_000;

/** Zoom, as this tutor has it set up. */
const zoom = {
  access: "a-1",
  granted: true,
  down: null as number | "silent" | null,
  type: 2,
  recording: {} as Row,
  heard: false,
  asked: [] as string[],
};
const say = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.restoreAllMocks();
  vi.stubEnv("ZOOM_OAUTH_CLIENT_ID", "id");
  vi.stubEnv("ZOOM_OAUTH_CLIENT_SECRET", "secret");
  Object.assign(zoom, {
    access: "a-1",
    granted: true,
    down: null,
    type: 2,
    heard: false,
    asked: [],
  });
  zoom.recording = {
    cloud_recording: true,
    recording_audio_transcript: true,
    auto_recording: "cloud",
  };
  world.row = {
    tutor_user_id: "t",
    zoom_oauth_enc: `S:${JSON.stringify({ refresh: "r-1", access: "a-1", expires: Date.now() + 3_600_000 })}`,
    zoom_connected_at: "2026-12-01T00:00:00Z",
    zoom_user_id: null,
  };
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const { pathname } = new URL(String(input));
    zoom.asked.push(pathname);
    if (zoom.down === "silent") throw new TypeError("no network");
    if (zoom.down) return say({}, zoom.down);
    if (pathname === "/oauth/token") {
      if (!zoom.granted) return say({ error: "invalid_grant" }, 400);
      zoom.access = "a-2";
      return say({ access_token: "a-2", refresh_token: "r-2", expires_in: 3600 });
    }
    const auth = (init!.headers as Record<string, string>).authorization;
    if (auth !== `Bearer ${zoom.access}`) return say({ code: 124 }, 401);
    if (pathname.endsWith("/settings"))
      return say({ recording: zoom.recording, other: "left out" });
    if (pathname.endsWith("/recordings"))
      return say({
        meetings: [{ recording_files: zoom.heard ? [{ file_type: "TRANSCRIPT" }] : [] }],
      });
    return say({ id: "z-1", email: "priya@example.com", type: zoom.type, phone_number: "555" });
  });
});

describe("checkZoom", () => {
  it("keeps whose account it is, the plan and the settings, and nothing else Zoom says", async () => {
    await checkZoom("t", 5 * MINUTE);
    expect(health()).toMatchObject({ health: "ok", account: "priya@example.com", plan: "paid" });
    expect(world.row.zoom_user_id).toBe("z-1");
    expect(JSON.stringify(world.row)).not.toMatch(/555|left out/);
  });

  it("asks once for two pages open at once, and not again until it is time", async () => {
    await Promise.all([checkZoom("t", 5 * MINUTE), checkZoom("t", 5 * MINUTE)]);
    expect(zoom.asked).toHaveLength(3);
    await checkZoom("t", 5 * MINUTE);
    expect(zoom.asked).toHaveLength(3);
  });

  it("sees a setting turned off, then on again", async () => {
    zoom.recording.cloud_recording = false;
    await checkZoom("t", MINUTE);
    expect(health().fix?.says).toMatch(/Cloud Recording is off/);
    zoom.recording.cloud_recording = true;
    later();
    await checkZoom("t", MINUTE);
    expect(health()).toMatchObject({ health: "ok", fix: null });
  });

  it.each(["silent", 429, 500, 503, 403] as const)(
    "no answer (%s) is never disconnected",
    async (down) => {
      await checkZoom("t", MINUTE);
      const known = world.row.zoom_checked_at;
      zoom.down = down;
      later();
      await checkZoom("t", MINUTE);
      expect(health()).toMatchObject({
        health: "unsure",
        fix: null,
        plan: "paid",
        checkedAt: known,
      });
      expect(world.row.zoom_oauth_enc).toBeTruthy();
      zoom.down = null;
      later();
      await checkZoom("t", MINUTE);
      expect(health().health).toBe("ok");
    }
  );

  it("renews a way in that ran out, and carries on", async () => {
    zoom.access = "a-elsewhere";
    await checkZoom("t", MINUTE);
    expect(health().health).toBe("ok");
    expect(world.row.zoom_oauth_enc).toContain("r-2");
  });

  it("taken back in Zoom: says so, with the account it was", async () => {
    await checkZoom("t", MINUTE);
    zoom.access = "gone";
    zoom.granted = false;
    later();
    await checkZoom("t", MINUTE);
    expect(health()).toMatchObject({ health: "fix", account: "priya@example.com" });
    expect(world.row).toMatchObject({ zoom_oauth_enc: null, zoom_connected_at: null });
  });

  it("the hourly run leaves alone one asked lately, and all when Zoom isn't set up", async () => {
    expect(await checkZooms()).toBe(1);
    expect(await checkZooms()).toBe(0);
    later();
    vi.stubEnv("ZOOM_OAUTH_CLIENT_ID", "");
    expect(await checkZooms()).toBe(0);
  });
});
