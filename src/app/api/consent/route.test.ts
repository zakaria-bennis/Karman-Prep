// GET /api/consent: whether this visitor is asked, from their region and their kept choice. The pages
// no longer read either while they are drawn (ConsentGate.tsx asks here), so this is where "the card
// shows only where it should" is decided.
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  cookie: null as string | null,
  headers: {} as Record<string, string>,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "karman_replay_consent" && state.cookie ? { value: state.cookie } : undefined,
    set: () => {},
    delete: () => {},
  }),
  headers: async () => ({ get: (k: string) => state.headers[k.toLowerCase()] ?? null }),
}));

import { GET } from "./route";

async function ask() {
  const res = await GET();
  return { state: ((await res.json()) as { state: string }).state, res };
}

beforeEach(() => {
  state.cookie = null;
  state.headers = {};
});

describe("GET /api/consent", () => {
  it("asks a visitor in the EU", async () => {
    state.headers = { "cf-ipcountry": "DE" };
    expect((await ask()).state).toBe("banner_show");
  });

  it("asks a visitor in California", async () => {
    state.headers = { "cf-ipcountry": "US", "cf-region-code": "CA" };
    expect((await ask()).state).toBe("banner_show");
  });

  it("does not ask a visitor in Texas", async () => {
    state.headers = { "cf-ipcountry": "US", "cf-region-code": "TX" };
    expect((await ask()).state).toBe("banner_hidden");
  });

  it("keeps a choice already made, wherever the visitor is", async () => {
    state.headers = { "cf-ipcountry": "DE" };
    state.cookie = "no";
    expect((await ask()).state).toBe("consent_no");
    state.cookie = "yes";
    expect((await ask()).state).toBe("consent_yes");
  });

  it("is never kept by a cache: the answer depends on the visitor", async () => {
    const { res } = await ask();
    expect(res.headers.get("cache-control")).toContain("no-store");
  });
});
