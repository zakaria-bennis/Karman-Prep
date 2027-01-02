// However slow or busy the AI is, each ask of it ends in time, its second tries and the waits between them
// together: a tutor's draft falls back to the plain one, and a message to the one without.
// loaded before the clock stands still: one of them loads these with its first question
import "@anthropic-ai/sdk";
import "@anthropic-ai/sdk/helpers/zod";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./ledger", () => ({ withinCap: async () => true, noteClaude: async () => {} }));
vi.mock("./switches", () => ({ everyoneHas: async () => true }));

import { answerAfterHours } from "@/lib/chat-assistant/claude";
import type { ChatAssistantInput } from "@/lib/chat-assistant/model";
import { claudeAssistant } from "@/lib/message-assistant/claude";
import type { AssistantInput } from "@/lib/message-assistant/model";
import { askModel, DRAFT_MS } from "@/lib/tutor-portal/ai";
import { modelChoice } from "@/lib/tutor-portal/status-turns";

vi.mock("@/lib/message-assistant/model", async (real) => ({
  ...(await real<object>()),
  buildAssistantPrompt: () => "A message.",
}));
vi.mock("@/lib/chat-assistant/model", async (real) => ({
  ...(await real<object>()),
  buildUserPrompt: () => "A question.",
}));
vi.mock("@/lib/chat-assistant/facts", () => ({ karmanFacts: () => "" }));

/** Never answers. */
const hangs = (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_done, stop) =>
    init!.signal!.addEventListener("abort", () => stop(new DOMException("late", "AbortError")))
  );
/** Too busy, and says to come back in a minute. */
const busy = async () =>
  Response.json(
    { error: { type: "rate_limit_error" } },
    { status: 429, headers: { "retry-after": "60" } }
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ANTHROPIC_API_KEY", "synthetic-not-a-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  // the timers of a test do not move the real one
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const stop = new AbortController();
    setTimeout(() => stop.abort(new DOMException("late", "TimeoutError")), ms);
    return stop.signal;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** How long it took to end, in seconds. */
async function lasts(ask: () => Promise<unknown>) {
  const from = Date.now();
  let end = 0;
  void ask().then(() => (end = Date.now()));
  await vi.advanceTimersByTimeAsync(600_000);
  return end ? Math.round((end - from) / 1000) : Infinity;
}
const write = (until?: number) =>
  askModel({ job: "status", system: "s", user: "u", maxTokens: 10, until });
const picks = [1, 2].map((n) => ({ skill: `Skill ${n}`, why: "missed" })) as Parameters<
  typeof modelChoice
>[0];

it.each([
  ["never answers", hangs],
  ["is busy", busy],
])("when it %s", async (_, answer) => {
  const fetched = vi.fn(answer);
  vi.stubGlobal("fetch", fetched);
  // the homework and the words one after the other, as a draft asks for them
  const draft = async () => {
    const until = Date.now() + DRAFT_MS;
    await modelChoice(picks, "Maya", "We did circles.", until);
    await write(until);
  };
  expect(await lasts(draft)).toBeLessThanOrEqual(60);
  expect(fetched).toHaveBeenCalled();
  // nobody waits for the hourly job's
  expect(await lasts(() => write())).toBeLessThanOrEqual(60);
  expect(await lasts(() => claudeAssistant().read({} as AssistantInput))).toBeLessThanOrEqual(90);
  expect(
    await lasts(() => answerAfterHours({ message: "How?" } as ChatAssistantInput))
  ).toBeLessThanOrEqual(30);
});

it("asks nothing once the time is over", async () => {
  const fetched = vi.fn(hangs);
  vi.stubGlobal("fetch", fetched);
  expect(await write(Date.now())).toBeNull();
  expect(fetched).not.toHaveBeenCalled();
});
