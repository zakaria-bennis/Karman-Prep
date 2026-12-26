import { describe, expect, it, vi } from "vitest";
vi.mock("@/app/learn/question-ask-actions", () => ({ actionAskAboutQuestion: vi.fn() }));
vi.mock("@/app/learn/check-work-actions", () => ({ actionCheckWork: vi.fn() }));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play: vi.fn() }) }));
import { runOf } from "./MistakeLogMore";

describe("the run a past answer was given in", () => {
  const run = "11111111-1111-4111-8111-111111111111";
  it("is read from its place in the log", () => {
    expect(runOf(`r:${run}:3`)).toBe(run);
  });
  it("is nothing for an answer from before runs were kept, or a made-up one", () => {
    expect(runOf(`c:${run}:3`)).toBeNull();
    expect(runOf("demo-4")).toBeNull();
  });
});
