import { describe, expect, it } from "vitest";
import { soundsInDanger } from "./danger";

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
