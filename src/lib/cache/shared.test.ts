import { afterEach, describe, expect, it, vi } from "vitest";
import { isSharedCachePath, sharedKey } from "./shared";

afterEach(() => vi.unstubAllEnvs());

describe("the shared cache's address", () => {
  it("carries this build's stamp, so a new deploy never reads an older build's copy", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://karmanprep.com/");
    vi.stubEnv("KP_BUILD_ID", "build-one");
    const one = sharedKey("daily-pick-math-2026-12-03");
    vi.stubEnv("KP_BUILD_ID", "build-two");
    const two = sharedKey("daily-pick-math-2026-12-03");
    expect(one).toBe("https://karmanprep.com/__kp-cache/build-one/daily-pick-math-2026-12-03");
    expect(two).not.toBe(one);
  });

  it("is a path the site refuses to serve", () => {
    const { pathname } = new URL(sharedKey("anything"));
    expect(isSharedCachePath(pathname)).toBe(true);
    expect(isSharedCachePath("/__kp-cachex")).toBe(false);
    expect(isSharedCachePath("/")).toBe(false);
  });
});
