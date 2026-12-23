// Karman's own AI: what is sent, what is taken as an answer, and what never reaches a log.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
vi.mock("server-only", () => ({}));
import { askJson } from "./ask-json";
import { aiHost, aiReady } from "./host";

const schema = z.object({ reply: z.string() });
const ask = {
  name: "tutor",
  schema,
  shape: '{"reply":"words"}',
  system: "Rules.",
  messages: [{ role: "user" as const, content: "a private question" }],
};
const says = (content: string, finish_reason = "stop") =>
  new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason }] }));
const log = vi.fn();

beforeEach(() => {
  vi.stubEnv("AI_API_KEY", "k");
  vi.stubEnv("AI_API_URL", "");
  vi.stubEnv("AI_MODEL", "");
  log.mockReset();
  vi.spyOn(console, "error").mockImplementation(log);
});
afterEach(() => vi.unstubAllEnvs());

describe("the host", () => {
  it("is DeepSeek's Flash until another is named, and off with no key", () => {
    expect(aiHost({ AI_API_KEY: "k" })).toEqual({
      url: "https://api.deepseek.com",
      key: "k",
      model: "deepseek-flash",
    });
    expect(aiHost({ AI_API_KEY: "k", AI_API_URL: "https://h.test/v1/", AI_MODEL: "m" })).toEqual({
      url: "https://h.test/v1",
      key: "k",
      model: "m",
    });
    expect(aiReady({ AI_API_KEY: " " })).toBe(false);
  });
});

describe("one call", () => {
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

  it("calls nothing with no key, and keeps every word out of the log", async () => {
    const call = vi.fn<typeof fetch>(async () => says("a private question, said back"));
    expect(await askJson(ask, call)).toBeNull();
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
    vi.stubEnv("AI_API_KEY", "");
    call.mockClear();
    expect(await askJson(ask, call)).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
});
