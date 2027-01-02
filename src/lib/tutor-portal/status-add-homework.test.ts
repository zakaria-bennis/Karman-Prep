// "Add the sentence": the homework sentence put into words that have none.
import { expect, it } from "vitest";
import { addHomework } from "./status";

const add = (text: string) => addHomework(text, "Ana", ["Percentages"], "2027-01-08");
const SAID = /For homework, Ana was assigned [^\n]*Percentages[^\n]*\./;

it("takes the place of a sentence that says there is none, before the signature", () => {
  for (const none of [
    "No homework this week.",
    "There is no homework this time.",
    "no homework!",
  ]) {
    const now = add(`Good work today. ${none} See you Monday.\n\nRosa`);
    expect(now).toMatch(SAID);
    expect(now).not.toMatch(/no homework/i);
    expect(now.startsWith("Good work today. For homework, ")).toBe(true);
    expect(now.endsWith(" See you Monday.\n\nRosa")).toBe(true);
  }
});

it("is a paragraph of its own when nothing was said of homework", () => {
  const now = add("Good work today.\n\nBest regards,\nRosa");
  expect(now).toMatch(SAID);
  expect(now).toMatch(/^Good work today\.\n\nFor homework, [^\n]*\n\nBest regards,\nRosa$/);
});
