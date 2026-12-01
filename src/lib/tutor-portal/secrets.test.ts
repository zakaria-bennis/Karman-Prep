import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("secrets", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("stores nothing without a key", async () => {
    vi.stubEnv("TUTOR_SECRETS_KEY", "");
    const { canStoreSecrets, seal, unseal } = await import("./secrets");
    expect(canStoreSecrets()).toBe(false);
    expect(seal("x")).toBeNull();
    expect(unseal("v1.a.b.c")).toBeNull();
  });
  it("seals and opens with a key, and refuses a tampered secret", async () => {
    vi.stubEnv("TUTOR_SECRETS_KEY", Buffer.alloc(32, 7).toString("base64"));
    const { seal, unseal } = await import("./secrets");
    const sealed = seal("ff-key-123")!;
    expect(sealed).not.toContain("ff-key-123");
    expect(unseal(sealed)).toBe("ff-key-123");
    const parts = sealed.split(".");
    parts[3] = Buffer.from("other").toString("base64url");
    expect(unseal(parts.join("."))).toBeNull();
  });
});
