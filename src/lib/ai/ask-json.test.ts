// Karman's own AI: which model is asked, what is sent, what is taken as an answer, what it costs, and what
// never reaches a log. No test calls an API.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  withinCap: vi.fn(async () => true),
  noteSpend: vi.fn<(...args: unknown[]) => Promise<void>>(async () => {}),
}));
vi.mock("./ledger", () => m);
import { askForm, askJson, askText } from "./ask-json";
import { AI_JOBS, aiHost, aiReady } from "./host";

const ask = {
  job: "tutor" as const,
  schema: z.object({ reply: z.string() }),
  shape: '{"reply":"words"}',
  system: ["Rules.", "The question.", "This student."],
  messages: [{ role: "user" as const, content: "a private question" }],
};
const log = vi.fn();
const on = (env: Record<string, string>) => {
  for (const k of ["ANTHROPIC_API_KEY", "DEEPSEEK_API_KEY", "AI_API_KEY", "AI_API_URL"])
    vi.stubEnv(k, env[k] ?? "");
  for (const k of ["AI_MODEL", "AI_MODEL_TUTOR"]) vi.stubEnv(k, env[k] ?? "");
};
beforeEach(() => {
  vi.clearAllMocks();
  m.withinCap.mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(log);
});
afterEach(() => vi.unstubAllEnvs());

describe("the model for each part", () => {
  it("is DeepSeek for every part, and off with no key for it", () => {
    for (const job of AI_JOBS)
      expect(aiHost({ DEEPSEEK_API_KEY: "d", ANTHROPIC_API_KEY: "a" }, job)).toEqual({
        kind: "openai",
        url: "https://api.deepseek.com",
        key: "d",
        model: "deepseek-flash",
      });
    expect(aiReady({ ANTHROPIC_API_KEY: "a" }, "tutor")).toBe(false);
    expect(aiReady({ DEEPSEEK_API_KEY: " " }, "tutor")).toBe(false);
  });
  it("moves one part to another company by a setting, and leaves the others", () => {
    const env = {
      ANTHROPIC_API_KEY: "a",
      DEEPSEEK_API_KEY: "d",
      AI_MODEL_MESSAGE_CHECK: "claude-haiku-5-5",
    };
    expect(aiHost(env, "message-check")).toEqual({
      kind: "claude",
      key: "a",
      model: "claude-haiku-5-5",
    });
    expect(aiHost(env, "tutor")).toMatchObject({ kind: "openai" });
  });
  it("never sends DeepSeek's key to another host", () => {
    const env = { AI_MODEL: "m", AI_API_URL: "https://h.test/v1/", DEEPSEEK_API_KEY: "d" };
    expect(aiHost(env, "tutor")).toBeNull();
    expect(aiHost({ ...env, AI_API_KEY: "k" }, "tutor")).toMatchObject({
      url: "https://h.test/v1",
      key: "k",
    });
  });
});

/** Claude's streamed reply, as its library reads it. */
const claudeSays = (text: string, stop_reason = "end_turn") => {
  const events = [
    {
      type: "message_start",
      message: {
        id: "m",
        type: "message",
        role: "assistant",
        model: "claude-sonnet-5-6",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 1, cache_read_input_tokens: 900 },
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason, stop_sequence: null },
      usage: { output_tokens: 50 },
    },
    { type: "message_stop" },
  ];
  return new Response(
    events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""),
    { headers: { "content-type": "text/event-stream" } }
  );
};

describe("a call to Claude, the way back", () => {
  beforeEach(() => on({ ANTHROPIC_API_KEY: "a", AI_MODEL: "claude-sonnet-5-6" }));

  it("holds it to the form, on low thinking, with the rules and the question kept for next time", async () => {
    const call = vi.fn<typeof fetch>(async () => claudeSays('{"reply":"Yes."}'));
    expect(await askJson(ask, call)).toEqual({ reply: "Yes." });
    expect(String(call.mock.calls[0][0])).toContain("api.anthropic.com/v1/messages");
    const sent = JSON.parse(String(call.mock.calls[0][1]?.body));
    expect(sent).toMatchObject({
      model: "claude-sonnet-5-6",
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema" } },
      messages: ask.messages,
    });
    expect(sent.system.map((b: { text: string }) => b.text)).toEqual(ask.system);
    expect(sent.system.map((b: object) => "cache_control" in b)).toEqual([true, true, false]);
    expect(m.noteSpend).toHaveBeenCalledWith(
      "tutor",
      "claude-sonnet-5-6",
      { input: 100, written: 0, cached: 900, output: 50 },
      true
    );
  });

  it("sends a picture in Claude's own way", async () => {
    const call = vi.fn<typeof fetch>(async () => claudeSays('{"reply":"Yes."}'));
    const content = [
      { type: "image_url" as const, image_url: { url: "https://x.test/a.png" } },
      { type: "text" as const, text: "What is x?" },
    ];
    await askJson({ ...ask, messages: [{ role: "user", content }] }, call);
    expect(JSON.parse(String(call.mock.calls[0][1]?.body)).messages[0].content[0]).toEqual({
      type: "image",
      source: { type: "url", url: "https://x.test/a.png" },
    });
  });

  it("tries again when the form was missed, and not when it refused or ran out of room", async () => {
    const again = vi.fn<typeof fetch>();
    again
      .mockResolvedValueOnce(claudeSays("{", "schema_enforcement_failed"))
      .mockResolvedValueOnce(claudeSays('{"reply":"Yes."}'));
    expect(await askJson(ask, again)).toEqual({ reply: "Yes." });
    for (const stop of ["refusal", "max_tokens"]) {
      const once = vi.fn<typeof fetch>(async () => claudeSays("{", stop));
      expect(await askJson(ask, once)).toBeNull();
      expect(once).toHaveBeenCalledTimes(1);
    }
    // what it cost is counted either way
    expect(m.noteSpend).toHaveBeenCalledTimes(4);
  });

  it("asks a refused key once and a busy host twice", async () => {
    for (const [status, times] of [
      [401, 1],
      [529, 2],
    ]) {
      const call = vi.fn<typeof fetch>(async () => new Response("{}", { status }));
      expect(await askJson(ask, call)).toBeNull();
      expect(call).toHaveBeenCalledTimes(times);
    }
  });
});

const says = (content: string, finish_reason = "stop") =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content }, finish_reason }],
      usage: { prompt_tokens: 1000, prompt_cache_hit_tokens: 900, completion_tokens: 50 },
    })
  );

describe("a call to DeepSeek", () => {
  beforeEach(() => on({ DEEPSEEK_API_KEY: "d" }));

  it("asks for JSON on low thinking, the rules first, and reads the answer", async () => {
    const call = vi.fn<typeof fetch>(async () => says('```json\n{"reply":"Yes."}\n```'));
    expect(await askJson(ask, call)).toEqual({ reply: "Yes." });
    const [url, init] = call.mock.calls[0];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    const sent = JSON.parse(String(init?.body));
    expect(sent).toMatchObject({
      model: "deepseek-flash",
      reasoning_effort: "low",
      response_format: { type: "json_object" },
    });
    expect(sent.messages[0].role).toBe("system");
    expect(sent.messages[0].content).toMatch(/^Rules\.[\s\S]*JSON[\s\S]*"reply"/);
    expect(m.noteSpend).toHaveBeenCalledWith(
      "tutor",
      "deepseek-flash",
      { input: 100, cached: 900, output: 50 },
      true
    );
  });

  it("tries once more after a busy host, an empty answer or one out of form", async () => {
    for (const first of [
      () => new Response("", { status: 503 }),
      () => says("   "),
      () => says('{"other":1}'),
      () => says("not json"),
    ]) {
      const call = vi.fn<typeof fetch>();
      call.mockResolvedValueOnce(first()).mockResolvedValueOnce(says('{"reply":"Yes."}'));
      expect(await askJson(ask, call)).toEqual({ reply: "Yes." });
      expect(call).toHaveBeenCalledTimes(2);
    }
  });

  it("does not pay twice for a refused key or an answer cut short", async () => {
    for (const only of [() => new Response("", { status: 401 }), () => says("{", "length")]) {
      const call = vi.fn<typeof fetch>(async () => only());
      expect(await askJson(ask, call)).toBeNull();
      expect(call).toHaveBeenCalledTimes(1);
    }
  });
});

describe("either way", () => {
  it("calls nothing with no key or past the day's cap", async () => {
    const call = vi.fn<typeof fetch>(async () => says('{"reply":"Yes."}'));
    on({});
    expect(await askJson(ask, call)).toBeNull();
    on({ DEEPSEEK_API_KEY: "d" });
    m.withinCap.mockResolvedValue(false);
    expect(await askForm(ask, call)).toEqual({ ok: false, why: "cap" });
    expect(call).not.toHaveBeenCalled();
  });

  it("still checks a chat message past the day's cap, with no thinking and the same verdict each time", async () => {
    on({ DEEPSEEK_API_KEY: "d" });
    m.withinCap.mockResolvedValue(false);
    const call = vi.fn<typeof fetch>(async () => says('{"reply":"Yes."}'));
    expect(await askJson({ ...ask, job: "message-check", effort: "none" }, call)).toEqual({
      reply: "Yes.",
    });
    expect(JSON.parse(String(call.mock.calls[0][1]?.body))).toMatchObject({
      reasoning_effort: "none",
      temperature: 0,
    });
    expect(m.withinCap).not.toHaveBeenCalled();
    expect(m.noteSpend.mock.calls[0][0]).toBe("message-check");
  });

  it("sends no name, and puts it back in the answer", async () => {
    on({ DEEPSEEK_API_KEY: "d" });
    const call = vi.fn<typeof fetch>(async () => says("S1, ask T1-Last about the radius."));
    const answer = await askText(
      {
        job: "after-hours",
        system: ["Rules."],
        messages: [{ role: "user", content: "im maya chen, maya@home.test. is Ms. Reyes there?" }],
        names: { S1: ["Maya", "Chen"], T1: ["Dana", "Reyes"] },
      },
      call
    );
    expect(answer).toBe("Maya, ask Reyes about the radius.");
    const sent = String(call.mock.calls[0][1]?.body);
    expect(sent).toContain("im S1 S1-Last, [email]. is Ms. T1-Last there?");
    expect(sent).not.toMatch(/maya|chen|reyes|home\.test/i);
    expect(JSON.parse(sent)).not.toHaveProperty("user_id");
  });

  it("lets one part think harder on another model by a setting, and leaves the others", async () => {
    on({ DEEPSEEK_API_KEY: "d" });
    vi.stubEnv("AI_EFFORT_TUTOR", "high");
    vi.stubEnv("AI_MODEL_TUTOR", "deepseek-v4-pro");
    const call = vi.fn<typeof fetch>(async () => says('{"reply":"Yes."}'));
    await askJson({ ...ask, job: "tutor" }, call);
    await askJson({ ...ask, job: "work" }, call);
    const sent = call.mock.calls.map((c) => JSON.parse(String(c[1]?.body)));
    expect(sent.map((b) => [b.model, b.reasoning_effort])).toEqual([
      ["deepseek-v4-pro", "high"],
      ["deepseek-flash", "low"],
    ]);
    // a word that is no effort changes nothing
    vi.stubEnv("AI_EFFORT_TUTOR", "enormous");
    await askJson({ ...ask, job: "tutor" }, call);
    expect(JSON.parse(String(call.mock.calls[2][1]?.body)).reasoning_effort).toBe("low");
  });

  it("keeps every word out of the log", async () => {
    on({ ANTHROPIC_API_KEY: "a", AI_MODEL: "claude-sonnet-5-6" });
    await askJson(ask, async () => claudeSays("a private question, said back"));
    on({ DEEPSEEK_API_KEY: "d" });
    await askJson(ask, async () => says("a private question, said back"));
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  });
});
