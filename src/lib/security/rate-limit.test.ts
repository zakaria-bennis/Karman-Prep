import { beforeEach, describe, expect, it, vi } from "vitest";

const cf = vi.hoisted(() => ({ env: null as Record<string, unknown> | null, throws: false }));

vi.mock("next/headers", () => ({
  headers: async () => {
    throw new Error("outside a request");
  },
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => {
    if (cf.throws) throw new Error("not in a Worker");
    return { env: cf.env ?? {} };
  },
}));

import { actionIp, clientIp, LIMITS, withinLimit } from "./rate-limit";

describe("withinLimit", () => {
  beforeEach(() => {
    cf.env = null;
    cf.throws = false;
  });

  it("outside a Worker, counts nothing", async () => {
    cf.throws = true;
    for (let i = 0; i < LIMITS.form + 2; i++) expect(await withinLimit("form", "local")).toBe(true);
  });

  it("refuses once the binding says the minute's calls are used up", async () => {
    let used = 0;
    cf.env = { FORM_LIMITER: { limit: async () => ({ success: ++used <= LIMITS.form }) } };
    const answers: boolean[] = [];
    for (let i = 0; i < LIMITS.form + 1; i++) answers.push(await withinLimit("form", "1.2.3.4"));
    expect(answers.filter(Boolean)).toHaveLength(LIMITS.form);
    expect(answers.at(-1)).toBe(false);
  });

  it("asks the binding for that kind, with a namespaced key", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    cf.env = { AI_LIMITER: { limit } };
    expect(await withinLimit("ai", "user_1")).toBe(false);
    expect(limit).toHaveBeenCalledWith({ key: "ai:user_1" });
  });

  it("lets the call through when the binding fails", async () => {
    cf.env = {
      FORM_LIMITER: {
        limit: async () => {
          throw new Error("down");
        },
      },
    };
    expect(await withinLimit("form", "1.2.3.4")).toBe(true);
  });
});

describe("clientIp", () => {
  it("reads Cloudflare's header, and shares one key without it", () => {
    expect(clientIp(new Headers({ "cf-connecting-ip": " 203.0.113.9 " }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("gives a server action called outside a request the shared key", async () => {
    expect(await actionIp()).toBe("unknown");
  });
});
