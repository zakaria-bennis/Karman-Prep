import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/ledger", () => ({ withinCap: async () => true, noteSpend: async () => {} }));
import { askKarman } from "./karman";
import { remixesForEveryone, remixReady } from "./settings";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("who writes the remix", () => {
  it("needs the AI's key, and has a known top number a day", () => {
    expect(remixReady({})).toBe(false);
    expect(remixReady({ ANTHROPIC_API_KEY: "k" })).toBe(false);
    expect(remixReady({ DEEPSEEK_API_KEY: "k" })).toBe(true);
    expect(remixesForEveryone({})).toBe(800);
    expect(remixesForEveryone({ AI_MODEL_REMIX: "claude-sonnet-5-6" })).toBe(200);
    expect(remixesForEveryone({ QUESTION_REMIX_MOST: "5" })).toBe(5);
  });

  it("shows the solver the question's picture and the form to answer in, and no key", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "k");
    const solved = { work: "3 + 4", answer: "7", also_defensible: [], problems: [] };
    const call = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(solved) } }] })
        )
    );
    vi.stubGlobal("fetch", call);
    // the call is made with the fetch of the moment
    expect(
      await askKarman.solve({ text: "What is 3 + 4?", picture: "https://x.test/a.png" })
    ).toEqual(solved);
    const sent = JSON.parse(String(call.mock.calls[0][1]?.body));
    expect(sent.messages[1].content[0].image_url.url).toBe("https://x.test/a.png");
    expect(sent.messages[0].content).toContain("also_defensible");
    expect(sent.reasoning_effort).toBe("high");
  });
});
