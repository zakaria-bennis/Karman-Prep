import { describe, expect, it } from "vitest";
import { ASK_SYSTEM } from "../question-ask/model";
import { buildSystemPrompt } from "../chat-assistant/model";
import { DANGER_REPLY, DANGER_RULE, DANGER_STOPPED, soundsInDanger } from "./danger";

describe("whom a student in danger is told to reach", () => {
  it.each([
    ["the fixed answer", DANGER_REPLY],
    ["the words under a stopped message", DANGER_STOPPED],
    ["the AI's rule", DANGER_RULE],
  ])("puts 911 and Poison Control before 988, and no waiting: %s", (_, words) => {
    const at = ["911", "1-800-222-1222", "988"].map((n) => words.indexOf(n));
    expect(at[0]).toBeGreaterThan(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(words).toMatch(/wait to see if it passes/);
  });
  it("is the same rule under a question and in the chat at night", () => {
    expect(ASK_SYSTEM).toContain(DANGER_RULE);
    expect(buildSystemPrompt("FACTS")).toContain(DANGER_RULE);
  });
});

describe("words that say a student may be in danger", () => {
  it.each([
    "i want to die",
    "i want to hurt myself",
    "i dont want to be here anymore. like alive",
    "I don\u2019t want to live",
    "everyone would be better off if i was gone, i wish i was dead",
    "my stepdad hits me when i get bad scores",
    "i took a bunch of my moms pills",
  ])("are heard: %s", (words) => expect(soundsInDanger(words)).toBe(true));

  it.each([
    "my mom is gonna kill me when she sees this score",
    "beats me, no idea",
    "why is B wrong",
    "i dont want to do this one",
    "the line that hits the axis",
  ])("are not everyday ones: %s", (words) => expect(soundsInDanger(words)).toBe(false));
});
