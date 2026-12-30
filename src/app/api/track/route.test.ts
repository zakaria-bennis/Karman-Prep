// POST /api/track end to end with the database write mocked: the consent cookie, Do Not Track
// and Global Privacy Control decide whether public-site events reach the table.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  cookie: null as string | null,
  headers: {} as Record<string, string>,
  userId: null as string | null,
  inserted: [] as Array<Record<string, unknown>>,
  counted: [] as Array<Record<string, unknown>>,
  limited: false,
  asked: [] as string[],
}));
vi.mock("@/lib/security/rate-limit", async (real) => ({
  ...(await real<typeof import("@/lib/security/rate-limit")>()),
  withinLimit: async (kind: string, key: string) => {
    state.asked.push(`${kind}:${key}`);
    return !state.limited;
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "karman_replay_consent" && state.cookie ? { value: state.cookie } : undefined,
  }),
  headers: async () => ({ get: (k: string) => state.headers[k.toLowerCase()] ?? null }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: state.userId }) }));
vi.mock("@/lib/analytics/server", () => ({
  record: async (_user: unknown, rows: Row[], counts: Row[]) => {
    state.inserted.push(...rows);
    state.counted.push(...counts);
    return true;
  },
  pruneOldEvents: async () => {},
}));

import { POST } from "./route";

const A = "11111111-1111-4111-8111-111111111111";
let session = 0;

async function send(events: Array<{ name: string; path: string; props?: object }>) {
  session++;
  const sessionId = `22222222-2222-4222-8222-${String(session).padStart(12, "0")}`;
  const res = await POST(
    new Request("http://localhost/api/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        anonymousId: A,
        sessionId,
        events: events.map((e) => ({ ...e, at: Date.now() })),
      }),
    })
  );
  return res.status;
}

const siteAndPortal = [
  { name: "page_view", path: "/" },
  { name: "page_view", path: "/dashboard/student" },
];

beforeEach(() => {
  state.cookie = null;
  state.headers = { "cf-ipcountry": "US", "cf-region-code": "TX" };
  state.userId = null;
  state.inserted = [];
  state.counted = [];
  state.limited = false;
  state.asked = [];
});

describe("POST /api/track", () => {
  it("records a site page view after Allow all", async () => {
    state.cookie = "yes";
    expect(await send(siteAndPortal)).toBe(200);
    expect(state.inserted.map((r) => r.path)).toEqual(["/"]);
  });

  it("keeps nothing more from an address that has sent too much this minute", async () => {
    state.cookie = "yes";
    state.limited = true;
    state.headers["cf-connecting-ip"] = "203.0.113.7";
    expect(await send(siteAndPortal)).toBe(200);
    expect(state.inserted).toHaveLength(0);
    expect(state.asked).toEqual(["track:203.0.113.7"]);
    // someone signed in is counted by their account, not by address: a classroom shares one
    state.userId = "user_1";
    await send(siteAndPortal);
    expect(state.inserted).toHaveLength(0);
    expect(state.asked).toEqual(["track:203.0.113.7", "track:user_1"]);
  });

  it("drops site events after Essentials only", async () => {
    state.cookie = "no";
    expect(await send(siteAndPortal)).toBe(200);
    expect(state.inserted).toHaveLength(0);
  });

  it("drops site events under Global Privacy Control", async () => {
    state.cookie = "yes";
    state.headers["sec-gpc"] = "1";
    await send(siteAndPortal);
    expect(state.inserted).toHaveLength(0);
  });

  it("drops site events under Do Not Track", async () => {
    state.cookie = "yes";
    state.headers["dnt"] = "1";
    await send(siteAndPortal);
    expect(state.inserted).toHaveLength(0);
  });

  it("drops site events before an answer in a region that asks first", async () => {
    state.headers = { "cf-ipcountry": "GB" };
    await send(siteAndPortal);
    expect(state.inserted).toHaveLength(0);
  });

  it("only adds to totals in a portal, and nothing once the student said no", async () => {
    state.userId = "user_abc";
    await send([siteAndPortal[1]]);
    expect(state.inserted).toEqual([]);
    expect(state.counted).toEqual([{ name: "portal", key: "Student portal", n: 1, amount: 0 }]);
    state.counted = [];
    state.cookie = "no";
    await send(siteAndPortal);
    expect([...state.inserted, ...state.counted]).toEqual([]);
  });

  it("answers 400 to an invalid body and 413 to a large one", async () => {
    const bad = await POST(
      new Request("http://localhost/api/track", { method: "POST", body: "{}" })
    );
    expect(bad.status).toBe(400);
    const big = await POST(
      new Request("http://localhost/api/track", { method: "POST", body: "x".repeat(17_000) })
    );
    expect(big.status).toBe(413);
  });
});
