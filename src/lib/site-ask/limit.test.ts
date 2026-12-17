import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

const { visitorKey, visitorSecret } = await import("./limit");

describe("the question bar's visitor key", () => {
  const day = new Date("2026-12-17T12:00:00Z");

  it("comes from the Worker's own CRON_SECRET, and the live site refuses without it", () => {
    const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;
    expect(visitorSecret(env({ NODE_ENV: "production", CRON_SECRET: "a" }))).toBe(
      "karman-site-ask-visitor:a"
    );
    expect(visitorSecret(env({ NODE_ENV: "production" }))).toBeNull();
    const dev = visitorSecret(env({ NODE_ENV: "development" }));
    expect(dev).toMatch(/^[0-9a-f]{64}$/);
    expect(visitorSecret(env({ NODE_ENV: "development" }))).toBe(dev);
  });

  it("is one key for one IPv6 /64 network, a new one for another network, key or day", async () => {
    const a = await visitorKey("2001:db8:1:2:aaaa::1", "k", day);
    expect(await visitorKey("2001:db8:1:2:bbbb::9", "k", day)).toBe(a);
    expect(await visitorKey("2001:db8:1:3::1", "k", day)).not.toBe(a);
    expect(await visitorKey("2001:db8:1:2:aaaa::1", "other", day)).not.toBe(a);
    expect(
      await visitorKey("2001:db8:1:2:aaaa::1", "k", new Date("2026-12-18T12:00:00Z"))
    ).not.toBe(a);
    expect(a).not.toContain("2001");
  });
});
