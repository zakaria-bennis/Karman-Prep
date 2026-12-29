// A tutor's Zoom token is refreshed by one at a time: a refresh token works once, so a second one at the same moment
// must never end a healthy connection. A refused refresh shows the account as not connected.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  db: null as unknown,
  /** Writes of new tokens that fail before one goes through. */
  failing: 0,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const db = m.db as ReturnType<typeof memorySupabase>;
    return {
      from: (table: string) => {
        const chain = db.client.from(table);
        const update = chain.update;
        chain.update = (value: unknown) => {
          const q = update(value);
          if (typeof (value as Row).zoom_oauth_enc !== "string" || m.failing === 0) return q;
          m.failing -= 1;
          const down = { data: null, error: { message: "TypeError: fetch failed" } };
          q.then = (ok) => Promise.resolve(down).then(ok);
          return q;
        };
        return chain;
      },
    };
  },
}));
vi.mock("./secrets", () => ({
  canStoreSecrets: () => true,
  seal: (s: string) => `S:${s}`,
  unseal: (s: string | null) => (s ? s.slice(2) : null),
}));

import { accessFor, askAccess } from "./links";

const sealed = (t: object) => `S:${JSON.stringify(t)}`;
const good = (access: string) =>
  sealed({ refresh: `r-${access}`, access, expires: Date.now() + 3_600_000 });
const old = sealed({ refresh: "r-old", access: "a-old", expires: 1 });
const row = () => (m.db as ReturnType<typeof memorySupabase>).tables.tutor_settings[0];
const answers = (body: unknown, status = 200, first = () => {}) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    first();
    return new Response(JSON.stringify(body), { status });
  });
const NEW = { access_token: "a-new", refresh_token: "r-new", expires_in: 3600 };
/** Runs it to its end, its waits passed over. */
const through = async <T>(work: Promise<T>): Promise<T> => {
  await vi.advanceTimersByTimeAsync(30_000);
  return work;
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.useFakeTimers();
  vi.stubEnv("ZOOM_OAUTH_CLIENT_ID", "id");
  vi.stubEnv("ZOOM_OAUTH_CLIENT_SECRET", "secret");
  m.failing = 0;
  m.db = memorySupabase({
    tutor_settings: [{ tutor_user_id: "t1", zoom_oauth_enc: old, zoom_connected_at: "2026-12-01" }],
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("a tutor's Zoom token", () => {
  it("is refreshed and kept, and the turn given back", async () => {
    answers(NEW);
    expect(await accessFor("zoom", "t1")).toBe("a-new");
    expect(row().zoom_oauth_enc).toContain("r-new");
    expect(row().zoom_refresh_until ?? null).toBeNull();
  });

  it("is asked for once by two at the same moment, however slow Zoom is", async () => {
    const asked = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      await new Promise((go) => setTimeout(go, 4_000));
      return new Response(JSON.stringify(NEW));
    });
    const both = Promise.all([askAccess("zoom", "t1"), askAccess("zoom", "t1")]);
    expect(await through(both)).toEqual([{ access: "a-new" }, { access: "a-new" }]);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("is left to whoever has the turn, and taken from one that died", async () => {
    const asked = answers(NEW);
    row().zoom_refresh_until = new Date(Date.now() + 60_000).toISOString();
    expect(await through(askAccess("zoom", "t1"))).toBe("unsure");
    expect(asked).not.toHaveBeenCalled();
    expect(row().zoom_connected_at).toBeTruthy();
    row().zoom_refresh_until = new Date(Date.now() - 1).toISOString();
    expect(await askAccess("zoom", "t1")).toEqual({ access: "a-new" });
  });

  it("is saved again when the first save fails", async () => {
    answers(NEW);
    m.failing = 2;
    expect(await through(accessFor("zoom", "t1"))).toBe("a-new");
    expect(row().zoom_oauth_enc).toContain("r-new");
  });

  it("refused: the connection stays when another refresh is saved a moment later", async () => {
    answers({ error: "invalid_grant" }, 400, () => {
      setTimeout(() => (row().zoom_oauth_enc = good("a-won")), 800);
    });
    expect(await through(accessFor("zoom", "t1"))).toBe("a-won");
    expect(row().zoom_connected_at).toBeTruthy();
  });

  it("refused, and nobody else has a newer one: not connected", async () => {
    answers({ error: "invalid_grant" }, 400);
    expect(await through(askAccess("zoom", "t1"))).toBe("refused");
    expect(row()).toMatchObject({
      zoom_oauth_enc: null,
      zoom_connected_at: null,
      zoom_lost_at: expect.any(String),
    });
  });

  it("never replaces an account connected while Zoom was asked", async () => {
    answers(NEW, 200, () => void (row().zoom_oauth_enc = good("a-other")));
    expect(await through(accessFor("zoom", "t1"))).toBe("a-other");
    expect(row().zoom_oauth_enc).toContain("a-other");
  });

  it("stays connected when the refusal is not about the tutor, or there is no answer", async () => {
    for (const [status, body] of [
      [401, { error: "invalid_client" }],
      [429, {}],
      [403, {}],
      [503, {}],
    ] as const) {
      answers(body, status);
      expect(await through(askAccess("zoom", "t1"))).toBe("unsure");
    }
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    expect(await through(accessFor("zoom", "t1"))).toBeNull();
    // and the turn is free again
    expect(row()).toMatchObject({ zoom_oauth_enc: old, zoom_connected_at: "2026-12-01" });
    expect(row().zoom_refresh_until ?? null).toBeNull();
  });

  it("is not handed out again when Zoom refused it before its time", async () => {
    row().zoom_oauth_enc = good("a-spent");
    const asked = answers({ access_token: "a-new" });
    expect(await askAccess("zoom", "t1")).toEqual({ access: "a-spent" });
    expect(asked).not.toHaveBeenCalled();
    expect(await askAccess("zoom", "t1", "a-spent")).toEqual({ access: "a-new" });
  });
});
