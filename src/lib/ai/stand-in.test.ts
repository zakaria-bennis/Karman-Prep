// The one call to the AI against a stand-in on this computer that answers, refuses, comes too late, answers
// nonsense and breaks off in the middle (scripts/ai/stand-in.mjs). No company is called.
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  withinCap: vi.fn(async () => true),
  noteSpend: vi.fn<(...args: unknown[]) => Promise<void>>(async () => {}),
}));
vi.mock("./ledger", () => m);
import { standIn } from "../../../scripts/ai/stand-in.mjs";
import { callKarmanClassifier } from "../moderation/karman-classifier";
import { askForm } from "./ask-json";

let server: Server;
const seen: { model: string; messages: unknown[] }[] = [];
const log = vi.fn();
beforeAll(async () => {
  server = standIn({ seen: (b: (typeof seen)[number]) => void seen.push(b) });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  vi.stubEnv("AI_API_KEY", "made-up");
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  server.close();
});
beforeEach(() => {
  seen.length = 0;
  log.mockClear();
  m.noteSpend.mockClear();
  vi.spyOn(console, "error").mockImplementation(log);
});
const acts = (how: string) =>
  vi.stubEnv("AI_API_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}/${how}`);
const ask = () =>
  askForm({
    job: "tutor",
    schema: z.object({ reply: z.string(), got_it: z.boolean().nullable() }),
    shape: '{"reply":"words","got_it":null}',
    system: ["Rules."],
    messages: [{ role: "user", content: "a private question" }],
    timeoutMs: 900,
    tryMs: 200,
  });

describe("the AI company", () => {
  it("answers", async () => {
    acts("answers");
    expect(await ask()).toMatchObject({ ok: true, said: { got_it: null } });
    expect(seen).toHaveLength(1);
  });

  it.each([
    ["refuses", "declined", 1, "declined"],
    ["late", "none", 2, "too slow"],
    ["nonsense", "none", 2, "not JSON"],
    ["stops", "none", 2, "insufficient_system_resource"],
    ["cut", "none", 2, "no connection"],
    ["busy", "none", 2, "status 429"],
    ["empty-purse", "none", 1, "no money left"],
  ])(
    "%s: says so within its time, and nothing a student wrote is logged",
    async (how, why, asked, said) => {
      acts(how);
      const began = Date.now();
      expect(await ask()).toEqual({ ok: false, why });
      expect(Date.now() - began).toBeLessThan(2000);
      expect(seen).toHaveLength(asked);
      // every try is counted, answered or not
      expect(m.noteSpend).toHaveBeenCalledTimes(asked);
      expect(String(log.mock.calls[0][0])).toContain(said);
      expect(JSON.stringify(log.mock.calls)).not.toContain("private");
    }
  );
});

describe("the check on a chat message", () => {
  it("lets a clean message through, and is told nothing of who wrote it", async () => {
    acts("answers");
    expect(await callKarmanClassifier("how do you set up 14?")).toEqual({
      flagged: false,
      reason: "fine",
    });
    expect(Object.keys(seen[0])).not.toContain("user_id");
  });
  it("throws with no answer, so the message is not delivered unchecked", async () => {
    acts("nonsense");
    await expect(callKarmanClassifier("hello")).rejects.toThrow("no usable verdict");
  });
  it("flags what the model will not look at", async () => {
    acts("refuses");
    expect(await callKarmanClassifier("hello")).toMatchObject({ flagged: true });
  });
});
