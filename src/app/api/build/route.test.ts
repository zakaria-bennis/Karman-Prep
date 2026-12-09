// GET /api/build: the build stamp alone, never cached (a page left open across a deploy asks it before
// reloading itself, src/lib/deploy/skew.ts).
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/build", () => {
  it("answers with this build's stamp and nothing else, never cached", async () => {
    vi.stubEnv("KP_BUILD_ID", "abc1234-mf3x9k");
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ build: "abc1234-mf3x9k" });
  });

  it("answers an empty stamp when the build has none, which a page reads as no answer", async () => {
    vi.stubEnv("KP_BUILD_ID", "");
    expect(await GET().json()).toEqual({ build: "" });
  });
});
