// @vitest-environment jsdom
// A timed section's answers are saved as they are given, in the background, and the newer of two
// devices' answers is the one shown and sent (reliability A10). Invented ids only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepAnswers, postAnswers, type SentAnswer } from "./kept-answers";
import { emptyWorkspace, loadWorkspaces, saveWorkspaces } from "./workspace";

const KEY = "run:m1";
const IDS = ["q1", "q2", "q3"];
const NOW = Date.parse("2026-12-12T15:10:00Z");
const flush = () => vi.advanceTimersByTimeAsync(0);

function start(over: Partial<Parameters<typeof keepAnswers>[0]> = {}) {
  const sent: SentAnswer[][] = [];
  const send = vi.fn(async (a: SentAnswer[]) => (sent.push(a), true));
  const kept = keepAnswers({ runId: "run", attemptKey: KEY, questionIds: IDS, send, ...over });
  return { kept, sent, send };
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("a timed section's answers", () => {
  it("go to the server as each is given, changed or cleared", async () => {
    const { kept, sent } = start();
    kept.pick("q1", "A");
    await flush();
    kept.pick("q1", "B");
    await flush();
    kept.pick("q1", null);
    await flush();
    expect(sent.map((batch) => batch.map((a) => a.answer))).toEqual([["A"], ["B"], [null]]);
    expect(kept.answers()).toEqual({});
    expect(Object.keys(kept.given())).toEqual(["q1"]);
  });

  it("the same answer reported again is not a new one", async () => {
    const { kept, send } = start();
    kept.pick("q1", "A");
    kept.pick("q1", "A");
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("one save at a time, and what was picked meanwhile goes in the next", async () => {
    let done = (_ok: boolean) => undefined as void;
    const send = vi
      .fn()
      .mockImplementationOnce(() => new Promise<boolean>((r) => (done = r)))
      .mockResolvedValue(true);
    const { kept } = start({ send });
    kept.pick("q1", "A");
    kept.pick("q2", "B");
    kept.pick("q3", "C");
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    done(true);
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].map((a: SentAnswer) => a.questionId)).toEqual(["q2", "q3"]);
  });

  it("one that fails is sent again, the newer answer standing over it", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(true);
    const { kept } = start({ send });
    kept.pick("q1", "A");
    await flush();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0]).toEqual([
      { questionId: "q1", answer: "A", at: new Date(NOW).toISOString() },
    ]);
  });

  it("a tab that died with no connection: the device still has its answers, and sends them", async () => {
    const dead = start({ send: vi.fn().mockRejectedValue(new Error("offline")) });
    dead.kept.pick("q1", "A");
    dead.kept.pick("q2", "B");
    dead.kept.stop();
    sessionStorage.clear();
    // the server had an older answer to the first
    const { kept, send } = start({
      picked: { q1: { answer: "D", at: "2026-12-12T15:05:00+00:00" } },
    });
    expect(kept.answers()).toEqual({ q1: "A", q2: "B" });
    expect(loadWorkspaces(KEY).q2.answer).toBe("B");
    kept.flush();
    await flush();
    expect(send.mock.calls[0][0].map((a: SentAnswer) => a.answer)).toEqual(["A", "B"]);
    kept.forget();
    expect(localStorage.length).toBe(0);
  });

  it("opened on another device, starts from what the server kept", () => {
    const { kept, send } = start({
      picked: {
        q1: { answer: "C", at: "2026-12-12T15:05:00+00:00" },
        q2: { answer: null, at: "2026-12-12T15:06:00+00:00" },
      },
    });
    expect(kept.answers()).toEqual({ q1: "C" });
    // the quiz screen reads these as it opens
    expect(loadWorkspaces(KEY).q1.answer).toBe("C");
    kept.flush();
    expect(send).not.toHaveBeenCalled();
  });

  it("back in the first tab, the answer given last stands, and one the server lacks is sent", async () => {
    const first = start().kept;
    first.pick("q1", "A");
    vi.setSystemTime(NOW + 60_000);
    first.pick("q2", "B");
    // what the tab shows is in its memory (the quiz screen writes it there)
    saveWorkspaces(KEY, {
      q1: { ...emptyWorkspace(), answer: "A", crossedOut: ["D"] },
      q2: { ...emptyWorkspace(), answer: "B" },
    });
    const { kept, sent } = start({
      picked: {
        // changed on a phone after this tab's A
        q1: { answer: "D", at: new Date(NOW + 30_000).toISOString() },
        // older than this tab's B
        q2: { answer: "C", at: new Date(NOW + 30_000).toISOString() },
      },
    });
    expect(kept.answers()).toEqual({ q1: "D", q2: "B" });
    expect(loadWorkspaces(KEY).q1).toMatchObject({ answer: "D", crossedOut: ["D"] });
    kept.flush();
    await flush();
    expect(sent).toEqual([[expect.objectContaining({ questionId: "q2", answer: "B" })]]);
  });

  it("times are on the server's clock", async () => {
    const { kept, sent } = start({ offset: 120_000 });
    kept.pick("q1", "A");
    await flush();
    expect(sent[0][0].at).toBe("2026-12-12T15:12:00.000Z");
  });

  it("an answer changed after the device's clock was set back is the later one", async () => {
    const { kept, sent } = start();
    kept.pick("q1", "A");
    vi.setSystemTime(NOW - 1_800_000);
    kept.pick("q1", "B");
    await flush();
    const [a, b] = sent.flat();
    expect(b.answer).toBe("B");
    expect(Date.parse(b.at)).toBeGreaterThan(Date.parse(a.at));
    // the server's clock read again: times are on it from then on
    kept.setOffset(1_800_000);
    kept.pick("q2", "C");
    expect(kept.given().q2).toBe("2026-12-12T15:10:00.000Z");
  });

  it("nothing is sent again once the section is submitted", async () => {
    const send = vi.fn().mockResolvedValue(false);
    const { kept } = start({ send });
    kept.pick("q1", "A");
    await flush();
    kept.forget();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("the same section on another device", () => {
  it("handed in there: says how many answers were refused, once, and sends no more", async () => {
    const send = vi.fn(async (_: SentAnswer[]) => "over" as const);
    const { kept } = start({ send });
    const told = vi.fn();
    kept.whenOver(told);
    kept.pick("q1", "A");
    kept.pick("q2", "B");
    await flush();
    expect(told).toHaveBeenCalledExactlyOnceWith(2);
    kept.pick("q3", "C");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("the later of the two answers is shown and handed in", async () => {
    const { kept } = start();
    kept.pick("q1", "A");
    kept.pick("q2", "B");
    await flush();
    const at = (ms: number) => new Date(NOW + ms).toISOString();
    const now = kept.take({
      q1: { answer: "C", at: at(5_000) },
      q2: { answer: "D", at: at(-5_000) },
      q3: { answer: "A", at: at(1_000) },
    });
    expect(now).toEqual({ q1: "C", q2: "B", q3: "A" });
    expect(kept.answers()).toEqual(now);
  });
});

describe("what the server says to an answer sent", () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each([
    [200, true],
    [409, "over"], // handed in on another device, or set aside: never sent again
    [401, false],
    [408, false],
    [429, false], // too busy is not a refusal
    [503, false],
  ])("%i: settled is %s", async (status, settled) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status }))
    );
    expect(await postAnswers("run", [])).toBe(settled);
  });
});
