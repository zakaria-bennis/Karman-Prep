// @vitest-environment jsdom
// The press's orb (kit.ts) is decoration: when its script will not load (Safari refuses new scripts
// while the page is leaving), there is simply no orb. Left uncaught, the failure read as a deploy and
// reloaded the page over the link that was opening (founder, 2026-12-08: two taps to the portal).
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("thinking-orbs", () => {
  throw Object.assign(new Error("Failed to load chunk /_next/static/chunks/orbs.js"), {
    name: "ChunkLoadError",
  });
});

const seen: unknown[] = [];
const note = (reason: unknown) => seen.push(reason);
process.on("unhandledRejection", note);
afterEach(() => {
  process.off("unhandledRejection", note);
});

describe("orb", () => {
  it("leaves no unhandled failure when its script will not load", async () => {
    const { orb } = await import("./kit");
    const host = document.createElement("span");
    document.body.append(host);
    const stop = orb(host);
    await new Promise((r) => setTimeout(r, 50));
    stop();
    expect(seen).toEqual([]);
    expect(host.childElementCount).toBe(0);
  });
});
