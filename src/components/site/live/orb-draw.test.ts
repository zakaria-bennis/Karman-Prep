// @vitest-environment jsdom
// The press's orb (kit.ts) when its script loads but drawing it fails: no orb, and nothing left
// uncaught for DeploySafety to read as a deploy (review of PR 486). orb.test.ts covers the script that
// will not load at all.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("thinking-orbs", () => ({ ThinkingOrb: () => null }));
vi.mock("react-dom/client", () => ({
  createRoot: () => {
    throw new Error("Synthetic failure while drawing the orb");
  },
}));

const seen: unknown[] = [];
const note = (reason: unknown) => seen.push(reason);
process.on("unhandledRejection", note);
afterEach(() => {
  process.off("unhandledRejection", note);
});

describe("orb", () => {
  it("leaves no unhandled failure when drawing it throws", async () => {
    const { orb } = await import("./kit");
    const host = document.createElement("span");
    document.body.append(host);
    const stop = orb(host);
    await new Promise((r) => setTimeout(r, 50));
    stop();
    expect(seen).toEqual([]);
  });
});
