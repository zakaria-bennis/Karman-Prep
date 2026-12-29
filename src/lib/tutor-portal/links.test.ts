// B13: two refreshes at once never leave a dead token stored, and a refused refresh shows the
// account as not connected.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  stored: "",
  reread: null as string | null,
  updates: [] as { row: Record<string, unknown>; eqs: [string, unknown][] }[],
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let reads = 0;
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.maybeSingle = async () => {
        reads++;
        return {
          data: {
            mail_provider: null,
            mail_token_enc: null,
            zoom_oauth_enc: db.reread ?? db.stored,
          },
          error: null,
        };
      };
      chain.update = (row: Record<string, unknown>) => {
        const u = { row, eqs: [] as [string, unknown][] };
        db.updates.push(u);
        const c: Record<string, unknown> = {};
        c.eq = (k: string, v: unknown) => (u.eqs.push([k, v]), c);
        c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
        return c;
      };
      void reads;
      return chain;
    },
  }),
}));
vi.mock("./secrets", () => ({
  canStoreSecrets: () => true,
  seal: (s: string) => `S:${s}`,
  unseal: (s: string | null) => (s ? s.slice(2) : null),
}));

import { accessFor, askAccess } from "./links";

const sealed = (t: object) => `S:${JSON.stringify(t)}`;
const old = sealed({ refresh: "r-old", access: "a-old", expires: 1 });

beforeEach(() => {
  process.env.ZOOM_OAUTH_CLIENT_ID = "id";
  process.env.ZOOM_OAUTH_CLIENT_SECRET = "secret";
  db.stored = old;
  db.reread = null;
  db.updates = [];
  vi.restoreAllMocks();
});

describe("accessFor (Zoom)", () => {
  it("saves new tokens only over the ones it refreshed from", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ access_token: "a-new", refresh_token: "r-new", expires_in: 3600 })
      )
    );
    expect(await accessFor("zoom", "t1")).toBe("a-new");
    expect(db.updates[0].eqs).toContainEqual(["zoom_oauth_enc", old]);
  });

  it("uses what a refresh that won the race stored", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 400 }));
    const first = { reads: 0 };
    db.reread = null;
    // the second read (after the failed refresh) sees the other refresh's tokens
    const won = sealed({ refresh: "r-won", access: "a-won", expires: Date.now() + 3_600_000 });
    const orig = db.stored;
    Object.defineProperty(db, "reread", {
      configurable: true,
      get: () => (first.reads++ === 0 ? orig : won),
      set: () => {},
    });
    expect(await accessFor("zoom", "t1")).toBe("a-won");
    expect(db.updates).toHaveLength(0);
    Object.defineProperty(db, "reread", { configurable: true, writable: true, value: null });
  });

  it("shows Zoom as not connected when Zoom refuses the refresh token", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 400 }));
    expect(await accessFor("zoom", "t1")).toBeNull();
    expect(db.updates[0].row).toEqual({
      zoom_oauth_enc: null,
      zoom_connected_at: null,
      zoom_lost_at: expect.any(String),
    });
    expect(db.updates[0].eqs).toContainEqual(["zoom_oauth_enc", old]);
  });

  it("stays connected when the refusal is not about the tutor", async () => {
    for (const [status, body] of [
      [401, { error: "invalid_client" }],
      [429, {}],
      [403, {}],
      [503, {}],
    ] as const) {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify(body), { status })
      );
      expect(await askAccess("zoom", "t1")).toBe("unsure");
    }
    expect(db.updates).toHaveLength(0);
  });

  it("does not hand out again a token Zoom refused before its time", async () => {
    db.stored = sealed({ refresh: "r", access: "a-spent", expires: Date.now() + 3_600_000 });
    const asked = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ access_token: "a-new" })));
    expect(await askAccess("zoom", "t1")).toEqual({ access: "a-spent" });
    expect(asked).not.toHaveBeenCalled();
    expect(await askAccess("zoom", "t1", "a-spent")).toEqual({ access: "a-new" });
  });

  it("stays connected after a network failure", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    expect(await accessFor("zoom", "t1")).toBeNull();
    expect(db.updates).toHaveLength(0);
  });
});
