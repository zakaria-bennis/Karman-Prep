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
    expect(remixReady({ ANTHROPIC_API_KEY: "k" })).toBe(true);
    expect(remixReady({ DEEPSEEK_API_KEY: "k" })).toBe(false);
    expect(remixesForEveryone({})).toBe(200);
    expect(remixesForEveryone({ AI_MODEL_REMIX: "deepseek-flash" })).toBe(800);
    expect(remixesForEveryone({ QUESTION_REMIX_MOST: "5" })).toBe(5);
  });

  it("says none could be had when Claude refuses the key, and asks nobody else", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    vi.stubEnv("DEEPSEEK_API_KEY", "k");
    const call = vi.fn<typeof fetch>(async () => new Response("{}", { status: 401 }));
    vi.stubGlobal("fetch", call);
    expect(await askKarman.solve({ text: "What is 3 + 4?" } as never)).toBeNull();
    expect(call).toHaveBeenCalledTimes(1);
    expect(String(call.mock.calls[0][0])).toContain("api.anthropic.com");
    const sent = JSON.parse(String(call.mock.calls[0][1]?.body));
    expect(sent).toMatchObject({ model: "claude-sonnet-5-6", output_config: { effort: "high" } });
  });

  it("shows the solver the question's picture and the form to answer in, and no key", async () => {
    vi.stubEnv("AI_MODEL_REMIX", "deepseek-flash");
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
