import { afterEach, expect, it, vi } from "vitest";
import { fromOurCron } from "./cron-secret";

const asking = (authorization?: string) =>
  new Request("https://example.test/api/cron/x", {
    headers: authorization ? { authorization } : {},
  });

afterEach(() => vi.unstubAllEnvs());

it("takes only the exact secret", () => {
  vi.stubEnv("CRON_SECRET", "right");
  expect(fromOurCron(asking("Bearer right"))).toBe(true);
  for (const wrong of [undefined, "right", "Bearer ", "Bearer righ", "Bearer right2"])
    expect(fromOurCron(asking(wrong))).toBe(false);
});

it("is closed when no secret is set", () => {
  vi.stubEnv("CRON_SECRET", "");
  expect(fromOurCron(asking("Bearer "))).toBe(false);
  expect(fromOurCron(asking("Bearer undefined"))).toBe(false);
});
