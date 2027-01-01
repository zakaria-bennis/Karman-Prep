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
  const BOTH = { DEEPSEEK_API_KEY: "d", ANTHROPIC_API_KEY: "a" };
  it("is Claude Sonnet for the tutor and Try one like it, and DeepSeek for the rest, with no setting", () => {
    const table = Object.fromEntries(AI_JOBS.map((job) => [job, aiHost(BOTH, job)?.model]));
    expect(table).toEqual({
      tutor: "claude-sonnet-5-6",
      work: "deepseek-flash",
      remix: "claude-sonnet-5-6",
      session: "deepseek-flash",
      status: "deepseek-flash",
      homework: "deepseek-flash",
      recap: "deepseek-flash",
      "message-check": "deepseek-flash",
      "after-hours": "deepseek-flash",
      "site-ask": "deepseek-flash",
      contact: "deepseek-flash",
      "message-drafts": "deepseek-flash",
      "score-report": "deepseek-flash",
    });
    expect(aiHost(BOTH, "tutor")).toMatchObject({ kind: "claude", key: "a" });
    expect(aiHost(BOTH, "work")).toEqual({
      kind: "openai",
      url: "https://api.deepseek.com",
      key: "d",
      model: "deepseek-flash",
    });
  });
  it("is off with no key for its own company, and never goes to the other", () => {
    const on = (env: Record<string, string>) => AI_JOBS.filter((job) => aiReady(env, job));
    expect(on({ ANTHROPIC_API_KEY: "a", DEEPSEEK_API_KEY: " " })).toEqual(["tutor", "remix"]);
    expect(on({ DEEPSEEK_API_KEY: "d" })).toEqual(
      AI_JOBS.filter((job) => job !== "tutor" && job !== "remix")
    );
  });
  it("moves one part by its own setting; the setting for all leaves the two on Claude", () => {
    const all = {
      ...BOTH,
      AI_MODEL: "deepseek-v4-pro",
      AI_MODEL_MESSAGE_CHECK: "claude-haiku-5-5",
    };
    expect(aiHost(all, "message-check")).toMatchObject({
      kind: "claude",
      model: "claude-haiku-5-5",
    });
    expect(aiHost(all, "work")?.model).toBe("deepseek-v4-pro");
    expect([aiHost(all, "tutor")?.model, aiHost(all, "remix")?.model]).toEqual([
      "claude-sonnet-5-6",
      "claude-sonnet-5-6",
    ]);
    expect(aiHost({ ...BOTH, AI_MODEL_TUTOR: "deepseek-flash" }, "tutor")).toMatchObject({
      kind: "openai",
      key: "d",
    });
  });
  it("never sends DeepSeek's key to another host", () => {
    const env = { AI_MODEL: "m", AI_API_URL: "https://h.test/v1/", DEEPSEEK_API_KEY: "d" };
    expect(aiHost(env, "work")).toBeNull();
    expect(aiHost({ ...env, AI_API_KEY: "k" }, "work")).toMatchObject({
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

describe("a call to Claude", () => {
  beforeEach(() => on({ ANTHROPIC_API_KEY: "a", DEEPSEEK_API_KEY: "d" }));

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

  it("asks a refused key once and a busy host twice, and never the other company", async () => {
    for (const [status, times, why] of [
      [401, 1, "off"],
      [403, 1, "off"],
      [402, 1, "off"],
      [529, 2, "none"],
    ] as const) {
      log.mockClear();
      m.noteSpend.mockClear();
      const call = vi.fn<typeof fetch>(async () => new Response("{}", { status }));
      expect(await askForm(ask, call)).toEqual({ ok: false, why });
      expect(call).toHaveBeenCalledTimes(times);
      for (const [url] of call.mock.calls) expect(String(url)).toContain("api.anthropic.com");
      // seen by the team: in the log, and as failed on /admin/ai
      expect(log).toHaveBeenCalledTimes(1);
      expect(m.noteSpend).toHaveBeenCalledTimes(times);
      expect(m.noteSpend.mock.calls[0][3]).toBe(false);
    }
  });

  it("never asks Sonnet not to think, which it turns down", async () => {
    vi.stubEnv("AI_EFFORT_TUTOR", "none");
    const call = vi.fn<typeof fetch>(async () => claudeSays('{"reply":"Yes."}'));
    await askJson(ask, call);
    const sent = JSON.parse(String(call.mock.calls[0][1]?.body));
    expect(sent).not.toHaveProperty("thinking");
    expect(sent.output_config.effort).toBe("low");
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
  const work = { ...ask, job: "work" as const };
  beforeEach(() => on({ DEEPSEEK_API_KEY: "d", ANTHROPIC_API_KEY: "a" }));

  it("asks for JSON on low thinking, the rules first, and reads the answer", async () => {
    const call = vi.fn<typeof fetch>(async () => says('```json\n{"reply":"Yes."}\n```'));
    expect(await askJson(work, call)).toEqual({ reply: "Yes." });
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
      "work",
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
      expect(await askJson(work, call)).toEqual({ reply: "Yes." });
      expect(call).toHaveBeenCalledTimes(2);
    }
  });

  it("does not pay twice for a refused key or an answer cut short", async () => {
    for (const only of [() => new Response("", { status: 401 }), () => says("{", "length")]) {
      const call = vi.fn<typeof fetch>(async () => only());
      expect(await askJson(work, call)).toBeNull();
      expect(call).toHaveBeenCalledTimes(1);
      expect(String(call.mock.calls[0][0])).toContain("api.deepseek.com");
    }
  });
});

describe("either way", () => {
  it("calls nothing with no key or past the day's cap", async () => {
    const call = vi.fn<typeof fetch>(async () => says('{"reply":"Yes."}'));
    on({});
    expect(await askJson(ask, call)).toBeNull();
    on({ DEEPSEEK_API_KEY: "d", ANTHROPIC_API_KEY: "a" });
    m.withinCap.mockResolvedValue(false);
    for (const job of ["tutor", "remix", "work"] as const)
      expect(await askForm({ ...ask, job }, call)).toEqual({ ok: false, why: "cap" });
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
    vi.stubEnv("AI_EFFORT_STATUS", "high");
    vi.stubEnv("AI_MODEL_STATUS", "deepseek-v4-pro");
    const call = vi.fn<typeof fetch>(async () => says('{"reply":"Yes."}'));
    await askJson({ ...ask, job: "status" }, call);
    await askJson({ ...ask, job: "work" }, call);
    const sent = call.mock.calls.map((c) => JSON.parse(String(c[1]?.body)));
    expect(sent.map((b) => [b.model, b.reasoning_effort])).toEqual([
      ["deepseek-v4-pro", "high"],
      ["deepseek-flash", "low"],
    ]);
    // a word that is no effort changes nothing
    vi.stubEnv("AI_EFFORT_STATUS", "enormous");
    await askJson({ ...ask, job: "status" }, call);
    expect(JSON.parse(String(call.mock.calls[2][1]?.body)).reasoning_effort).toBe("low");
  });

  it("keeps every word out of the log", async () => {
    on({ ANTHROPIC_API_KEY: "a", DEEPSEEK_API_KEY: "d" });
    await askJson(ask, async () => claudeSays("a private question, said back"));
    await askJson({ ...ask, job: "work" }, async () => says("a private question, said back"));
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  });
});
