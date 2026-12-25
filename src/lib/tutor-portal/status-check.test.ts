// What a model may put in front of a tutor: the shape of a summary, and only numbers we hold.
import { describe, expect, it } from "vitest";
import { holds } from "./status-check";

const known =
  "1390 total, 690 Reading and Writing, 700 Math, up 40. 84 questions, 79 percent right";
const filler =
  "We worked through the method step by step and practiced it on several questions until it was comfortable, and then we talked about how to recognize the same setup on a new problem and what to do first when it appears under time pressure in the second module.";
const good = `Maya scored a 1390 (690 Reading and Writing, 700 Math), 40 points higher than before. ${filler}\n\nIn Math, we covered Percentages, setting a starting value of 100 and writing a 12 percent increase as 1.12. ${filler}`;

describe("holds", () => {
  it("takes a summary that keeps to the facts", () => {
    expect(holds(good, `${known} 12 percent`)).toBe(true);
  });
  it("refuses a score or a percent nobody gave it", () => {
    expect(holds(good.replace("1390", "1450"), `${known} 12 percent`)).toBe(false);
    expect(holds(good, known)).toBe(false);
  });
  it("refuses one that is too short, one paragraph, or carries its own headings", () => {
    expect(holds("Maya did well.\n\nWe covered Percentages.", known)).toBe(false);
    expect(holds(good.replace("\n\n", " "), `${known} 12`)).toBe(false);
    expect(holds(`Session Summary\n\n${good}`, `${known} 12`)).toBe(false);
    expect(holds(`${good}\n\nBest regards,\nDana`, `${known} 12`)).toBe(false);
  });
});
