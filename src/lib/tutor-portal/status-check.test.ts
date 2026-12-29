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
  it("checks what is said of the student, in figures or words", () => {
    const facts = `${known} 12 percent`;
    const add = (words: string) => good.replace("In Math,", `${words} In Math,`);
    // round numbers belong to the mathematics until they are said of the student
    expect(holds(add("Accuracy is now 90 percent."), facts)).toBe(false);
    expect(holds(add("Maya got 3 of the last 10 right."), facts)).toBe(false);
    expect(holds(add("Maya missed eight of the last eleven."), facts)).toBe(false);
    expect(holds(add("Maya answered fifteen questions."), facts)).toBe(false);
    expect(holds(add("The angles add to 180 degrees."), facts)).toBe(true);
    expect(holds(add("One of the questions took two tries."), facts)).toBe(true);
  });
  it("knows a number said aloud in the session", () => {
    const heard = `${known} 12 percent. I got a thirteen ninety. Six fifty in math. Seventy five percent. Eight of ten.`;
    const add = (words: string) => good.replace("In Math,", `${words} In Math,`);
    expect(holds(add("Maya had a 650 in Math before."), heard)).toBe(true);
    expect(holds(add("Accuracy was 75 percent, 8 of 10."), heard)).toBe(true);
    expect(holds(add("Accuracy was 85 percent."), heard)).toBe(false);
  });
});
