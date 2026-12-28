// How a question and a check are sent: each on a request of its own, and never waited for without end.
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/app/learn/question-ask-actions", () => ({ actionAnswerLooksWrong: vi.fn() }));
import { askFrom, checkWorkFrom } from "./send-ask";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const RUN = { runId: "r" };

it("uses no server action for what waits on the AI, so the next answer never waits behind it", async () => {
  const sent: [string, unknown][] = [];
  vi.stubGlobal("fetch", async (to: string, init: RequestInit) => {
    sent.push([to, init.body instanceof FormData ? "sound" : JSON.parse(String(init.body))]);
    return { json: async () => ({ ok: false, why: "limit" }) };
  });
  const ask = askFrom(RUN);
  const earlier = [{ from: "karman" as const, text: "Hi", doubt: "sent" as const }];
  expect(await ask("q", { how: "ask", text: "Why?" }, earlier)).toEqual({
    ok: false,
    why: "limit",
  });
  await ask("q", { how: "back", sound: new Uint8Array(2) }, []);
  await checkWorkFrom(RUN).check("q", { pieces: [{ math: "x=1", from: "writing" }] });
  expect(sent.map(([to]) => to)).toEqual(["/api/play/ask", "/api/play/talk", "/api/play/work"]);
  expect(sent[0][1]).toEqual({
    runId: "r",
    questionId: "q",
    how: "ask",
    question: "Why?",
    earlier: [{ from: "karman", text: "Hi" }],
  });
  expect(sent[2][1]).toMatchObject({ runId: "r", questionId: "q", pieces: [{ math: "x=1" }] });
});

it("gives up on a connection that went dead, after the longest the server waits", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    (_: string, init: RequestInit) =>
      new Promise((_done, fail) =>
        init.signal!.addEventListener("abort", () => fail(new Error("aborted")))
      )
  );
  const over = vi.fn();
  void checkWorkFrom(RUN).check("q", {}).catch(over);
  await vi.advanceTimersByTimeAsync(45_000);
  expect(over).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(11_000);
  expect(over).toHaveBeenCalledOnce();
});
