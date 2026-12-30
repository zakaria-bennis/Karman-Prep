import { describe, expect, it } from "vitest";
import { ingest, type IngestRequest } from "./ingest";
import { EventLimiter } from "./rate-limit";
import { EVENTS_PER_MINUTE, normalizePath, surfaceOf } from "./shared";

const NOW = Date.UTC(2026, 10, 12, 18);
const A = "11111111-1111-4111-8111-111111111111";
const S = "22222222-2222-4222-8222-222222222222";

function body(events: unknown[], extra: Record<string, unknown> = {}) {
  return JSON.stringify({ anonymousId: A, sessionId: S, device: "phone", events, ...extra });
}
const ev = (name: string, path: string, props?: Record<string, unknown>) => ({
  name,
  path,
  at: NOW - 1000,
  ...(props ? { props } : {}),
});

function run(over: Partial<IngestRequest>, limiter = new EventLimiter()) {
  return ingest(
    {
      body: body([ev("page_view", "/pricing")]),
      userId: null,
      address: "203.0.113.7",
      consentCookie: "yes",
      region: { country: "US", region: "TX" },
      dnt: null,
      gpc: null,
      ...over,
    },
    { now: NOW, limiter }
  );
}

describe("validation", () => {
  it("accepts a valid batch and keeps only the allowed columns", () => {
    const r = run({});
    expect(r.status).toBe(200);
    expect(r.rows).toEqual([
      expect.objectContaining({
        name: "page_view",
        path: "/pricing",
        surface: "site",
        user_id: null,
        anonymous_id: A,
        session_id: S,
        device: "phone",
        props: {},
      }),
    ]);
    expect(JSON.stringify(r.rows)).not.toMatch(/ip|email/i);
  });

  it("rejects bad JSON, unknown events, unknown fields and oversize bodies", () => {
    expect(run({ body: "{nope" }).status).toBe(400);
    expect(run({ body: body([ev("buy_stuff", "/")]) }).status).toBe(400);
    expect(run({ body: body([ev("page_view", "/")], { ip: "1.2.3.4" }) }).status).toBe(400);
    expect(run({ body: body([]) }).status).toBe(400);
    expect(run({ body: body([ev("page_view", "/")], { pad: "x".repeat(20_000) }) }).status).toBe(
      413
    );
    const many = Array.from({ length: 26 }, () => ev("page_view", "/"));
    expect(run({ body: body(many) }).status).toBe(400);
  });

  it("drops events whose props are not on the event's list (no free text)", () => {
    const r = run({
      body: body([
        ev("page_view", "/", { note: "my email is a@b.com" }),
        ev("ui_click", "/", { target: "hello there friend" }),
        ev("calculator_opened", "/learn/practice/x", { note: "a question" }),
        ev("page_time", "/", { seconds: 42 }),
      ]),
    });
    expect(r.rows.map((x) => x.name)).toEqual(["page_time"]);
    expect(r.dropped).toBe(3);
  });

  it("rejects campaign tags that hold an address", () => {
    const r = run({
      body: body([ev("page_view", "/")], { entry: { utmSource: "kid@example.com" } }),
    });
    expect(r.status).toBe(400);
  });

  it("cleans paths: no query, ids replaced", () => {
    expect(normalizePath("/learn/practice/3f2c8a1e-1111-4111-8111-111111111111?x=1#y")).toBe(
      "/learn/practice/:id"
    );
    expect(normalizePath("/admin/students/user_2abcDEF123")).toBe("/admin/students/:id");
    expect(normalizePath("/join/someone@example.com")).toBe("/join/:id");
    // a Page Studio invite's secret never reaches analytics, short or long
    expect(normalizePath(`/studio/join/${"aB3_-".repeat(8)}abc?x=1`)).toBe("/studio/join/:id");
    expect(normalizePath("/studio/join/short")).toBe("/studio/join/:id");
    expect(surfaceOf("/")).toBe("site");
    expect(surfaceOf("/pricing")).toBe("site");
    expect(surfaceOf("/dashboard/student")).toBe("portal");
    // the pages that were taken for portals until 2026-12-30, and an address that does not exist
    for (const p of [
      "/onboarding",
      "/reserve/pay",
      "/call",
      "/contact",
      "/teach",
      "/checkout/pay",
      "/nope",
    ])
      expect(surfaceOf(p)).toBe("site");
    expect(surfaceOf("/admin/money")).toBe("ours");
  });

  it("puts where the visit came from on its first site page view only", () => {
    const r = run({
      body: body([ev("page_view", "/"), ev("page_view", "/pricing")], {
        entry: { referrerHost: "Google.com", utmSource: "newsletter", utmCampaign: "fall" },
      }),
    });
    expect(r.rows[0]).toMatchObject({ referrer_host: "google.com", utm_source: "newsletter" });
    expect(r.rows[1].referrer_host).toBeUndefined();
  });

  it("replaces a browser time from the future with the server's", () => {
    const r = run({ body: body([{ name: "page_view", path: "/", at: NOW + 99_999_999 }]) });
    expect(r.rows[0].occurred_at).toBe(new Date(NOW).toISOString());
  });
});

describe("consent gate", () => {
  const mixed = body([
    ev("page_view", "/pricing"),
    ev("cta_click", "/pricing", { to: "sign_up" }),
    ev("page_view", "/dashboard/student"),
    ev("page_time", "/dashboard/student/library", { seconds: 40 }),
  ]);

  it("adds portal use to the day's totals, with nobody on them", () => {
    const r = run({ body: mixed, userId: "user_1" });
    expect(r.rows.map((x) => x.name)).toEqual(["page_view", "cta_click"]);
    expect(r.counts).toEqual([
      { name: "page", key: "/pricing", n: 1, amount: 0 },
      { name: "portal", key: "Student portal", n: 1, amount: 0 },
      { name: "portal", key: "Library", n: 0, amount: 40 },
    ]);
  });

  it("keeps no visit without its ids, and totals an unknown address as other", () => {
    const r = run({
      body: body([ev("page_view", "/made-up-address")], {
        anonymousId: undefined,
        sessionId: undefined,
      }),
    });
    expect(r.rows).toEqual([]);
    expect(r.counts).toEqual([{ name: "page", key: "other", n: 1, amount: 0 }]);
  });

  it("keeps nothing at all after Essentials only", () => {
    const r = run({ body: mixed, consentCookie: "no", userId: "user_1" });
    expect([...r.rows, ...r.counts]).toEqual([]);
  });

  it("drops site events under Global Privacy Control or Do Not Track", () => {
    expect(run({ body: mixed, gpc: "1" }).rows).toHaveLength(0);
    expect(run({ body: mixed, dnt: "1" }).rows).toHaveLength(0);
    expect(run({ body: mixed, dnt: "1", userId: "user_1" }).counts).toEqual([]);
  });

  it("drops site events before an answer where the banner asks first", () => {
    const r = run({ body: mixed, consentCookie: null, region: { country: "DE", region: null } });
    expect(r.rows).toHaveLength(0);
  });

  it("records nothing from a portal page when signed out", () => {
    const r = run({ body: body([ev("page_view", "/dashboard/student")]) });
    expect(r.rows).toHaveLength(0);
  });
});

describe("rate limit", () => {
  const batch = (visit: number) =>
    body(
      Array.from({ length: 25 }, () => ev("page_view", "/")),
      { sessionId: `22222222-2222-4222-8222-${String(visit).padStart(12, "0")}` }
    );
  const kept = (times: number, over: Partial<IngestRequest>, limiter: EventLimiter) =>
    Array.from({ length: times }, (_, i) => run({ body: batch(i), ...over }, limiter).rows.length)
      // however many visits the browser says it is
      .reduce((a, b) => a + b, 0);

  it("caps a signed-in person's events per minute, whatever visit they claim", () => {
    const limiter = new EventLimiter();
    expect(kept(10, { userId: "user_1" }, limiter)).toBe(EVENTS_PER_MINUTE.person);
    expect(kept(1, { userId: "user_2" }, limiter)).toBe(25);
    expect(limiter.take("person:user_1", 10, EVENTS_PER_MINUTE.person, NOW + 61_000)).toBe(10);
  });

  it("caps an address, high enough for a classroom", () => {
    const limiter = new EventLimiter();
    expect(kept(60, {}, limiter)).toBe(EVENTS_PER_MINUTE.address);
    expect(kept(1, { address: "203.0.113.8" }, limiter)).toBe(25);
  });
});
